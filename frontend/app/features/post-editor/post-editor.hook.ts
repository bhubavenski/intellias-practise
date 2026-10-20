import { useMutation } from '@tanstack/react-query';
import { okAsync, type ResultAsync } from 'neverthrow';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { unwrapOrThrow } from '~/api/query';
import type { Book, NewPost, Post, User, Visibility } from '~/api/generated';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { uploadImageFile } from '~/features/image/image.data';
import { publishPost } from '~/features/post/post.data';
import { useBookFromAddress } from './book-from-address.hook';
import { coverFileError } from './cover-file';
import type { DraftStatus } from './editor-status-bar';
import type { BodyChange } from './post-body-editor';
import {
  discardDraft,
  EMPTY_DRAFT,
  isEmptyDraft,
  loadDraft,
  saveDraft,
  type PostDraft,
} from './post-draft.storage';
import { publishFeedback, type PostFieldErrors, type PublishFailure } from './publish-feedback';

export const MAX_BODY_LENGTH = 10000;

/** What the API would refuse, checked before the post is sent. */
const publishableDraftSchema = z.object({
  title: z.string().trim().min(1, 'Write a title.'),
  body: z
    .string()
    .trim()
    .max(MAX_BODY_LENGTH, `Write up to ${MAX_BODY_LENGTH} characters.`),
});

/** A chosen cover, and its address on the page while it's shown. */
type Cover = { file: File; url: string };

/** Kept so that publishing again after a failure doesn't upload the same file twice. */
type UploadedCover = { file: File; imageId: string };

/** The body editor starts again, empty, when the draft is discarded. */
type BodyEditorStart = { key: number; markdown: string };

/**
 * The post that `author` writes, kept as a draft on every change, its preview, and publishing it.
 * The cover isn't in the draft, and is uploaded only when the post is published.
 */
export function usePostEditor(author: User) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<PostDraft>(() => loadDraft(author.id) ?? EMPTY_DRAFT);
  const [isDraftKept, setIsDraftKept] = useState(true);
  const [bodyEditorStart, setBodyEditorStart] = useState<BodyEditorStart>(() => ({
    key: 0,
    markdown: draft.body,
  }));
  const [wordCount, setWordCount] = useState(0);
  const [cover, setCover] = useState<Cover>();
  const [errors, setErrors] = useState<PostFieldErrors>({});
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [previewedAt, setPreviewedAt] = useState<string>();
  const uploadedCover = useRef<UploadedCover>(undefined);
  const publishing = useMutation<Post, PublishFailure>({
    mutationFn: () => unwrapOrThrow(sendPost()),
    onSuccess: showPublishedPost,
    onError: showPublishFailure,
  });
  useEffect(keepDraft, [author.id, draft]);
  useBookFromAddress(changeBook);
  useEffect(releaseCoverUrl, [cover]);
  const draftStatus = currentDraftStatus();

  return {
    draft,
    bodyEditorStart,
    wordCount,
    draftStatus,
    coverUrl: cover?.url,
    errors,
    isFocusMode,
    previewedAt,
    isPreviewing: previewedAt !== undefined,
    isPublishing: publishing.isPending,
    changeTitle,
    changeSummary,
    changeBody,
    changeTags,
    changeBook,
    changeVisibility,
    chooseCover,
    removeCover,
    setIsFocusMode,
    setIsPreviewing,
    discard,
    publish,
  };

  function keepDraft() {
    setIsDraftKept(saveDraft(author.id, draft).isOk());
  }

  function releaseCoverUrl() {
    return () => {
      if (cover) URL.revokeObjectURL(cover.url);
    };
  }

  function currentDraftStatus(): DraftStatus {
    if (isEmptyDraft(draft)) return 'empty';
    return isDraftKept ? 'saved' : 'not-saved';
  }

  function changeDraft(changes: Partial<PostDraft>) {
    setDraft((current) => ({ ...current, ...changes }));
  }

  function changeTitle(title: string) {
    changeDraft({ title });
    setErrors(({ title: _title, ...others }) => others);
  }

  function changeSummary(summary: string) {
    changeDraft({ summary });
  }

  function changeBody({ markdown, wordCount: words }: BodyChange) {
    changeDraft({ body: markdown });
    setWordCount(words);
  }

  function changeTags(tags: string[]) {
    changeDraft({ tags });
  }

  function changeBook(book: Book | null) {
    changeDraft({ book });
    setErrors(({ book: _book, ...others }) => others);
  }

  function changeVisibility(visibility: Visibility) {
    changeDraft({ visibility });
  }

  function chooseCover(file: File) {
    const error = coverFileError(file);
    setErrors(({ cover: _cover, ...others }) => (error ? { ...others, cover: error } : others));
    if (!error) setCover({ file, url: URL.createObjectURL(file) });
  }

  function removeCover() {
    setCover(undefined);
    setErrors(({ cover: _cover, ...others }) => others);
  }

  function setIsPreviewing(isPreviewing: boolean) {
    setPreviewedAt(isPreviewing ? new Date().toISOString() : undefined);
  }

  function discard() {
    discardDraft(author.id);
    setDraft(EMPTY_DRAFT);
    setBodyEditorStart(({ key }) => ({ key: key + 1, markdown: '' }));
    setWordCount(0);
    setCover(undefined);
    setErrors({});
  }

  function publish() {
    const checked = publishableDraftSchema.safeParse(draft);
    if (!checked.success) {
      const { fieldErrors } = z.flattenError(checked.error);
      setErrors({ title: fieldErrors.title?.[0], body: fieldErrors.body?.[0] });
      return;
    }

    setErrors({});
    publishing.mutate();
  }

  function sendPost(): ResultAsync<Post, PublishFailure> {
    return coverImageId().andThen((imageId) =>
      withFreshAccessToken(() => publishPost(newPost(imageId)))
    );
  }

  function coverImageId(): ResultAsync<string | null, PublishFailure> {
    if (!cover) return okAsync(null);
    const { file } = cover;
    if (uploadedCover.current?.file === file) return okAsync(uploadedCover.current.imageId);

    return withFreshAccessToken(() => uploadImageFile(file)).map(({ id }) => {
      uploadedCover.current = { file, imageId: id };
      return id;
    });
  }

  function newPost(coverImageId: string | null): NewPost {
    const { title, summary, body, tags, book, visibility } = draft;
    const bookKey = book?.openLibraryKey ?? null;

    return { title, summary, body, tags, bookKey, visibility, coverImageId };
  }

  function showPublishedPost(post: Post) {
    discardDraft(author.id);
    navigate(`/posts/${post.id}`);
  }

  function showPublishFailure(error: PublishFailure) {
    // The API may have dropped the uploaded image, or given it to a post whose answer was lost.
    const isUploadedCoverUnusable =
      'code' in error && (error.code === 'IMAGE_IN_USE' || error.code === 'UNKNOWN_IMAGE');
    if (isUploadedCoverUnusable) uploadedCover.current = undefined;

    const feedback = publishFeedback(error);
    if (feedback.kind === 'fields') setErrors(feedback.errors);
    else notify.error(feedback.message);
  }
}
