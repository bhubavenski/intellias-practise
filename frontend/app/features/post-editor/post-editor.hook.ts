import { useMutation, useQueryClient } from '@tanstack/react-query';
import { okAsync, type ResultAsync } from 'neverthrow';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { unwrapOrThrow } from '~/api/query';
import type { Book, Post, PostDraft as PostFields, User, Visibility } from '~/api/generated';
import { notify } from '~/components/notify';
import { withFreshAccessToken } from '~/features/auth/access-token';
import { feedKey } from '~/features/feed/feed.queries';
import { imageUrl, uploadImageFile } from '~/features/image/image.data';
import { publishPost, saveEditedPost, type PublishedPost } from '~/features/post/post.data';
import { usePrefillForms } from '~/prefill-forms';
import { SAMPLE_POST_DRAFT } from '~/sample-form-values';
import { useBookFromAddress } from './book-from-address.hook';
import { coverFileError } from './cover-file';
import type { DraftStatus } from './editor-status-bar';
import type { BodyChange } from './post-body-editor';
import {
  discardDraft,
  EMPTY_DRAFT,
  isUnchangedDraft,
  loadDraft,
  saveDraft,
  type DraftSlot,
  type PostDraft,
} from './post-draft.storage';
import { publishFeedback, type PostFieldErrors, type PublishFailure } from './publish-feedback';

export const MAX_BODY_LENGTH = 10000;

const ALREADY_PUBLISHED_MESSAGE =
  'This post was already published. To change it, find it among your posts and choose Edit.';

/** What the API would refuse, checked before the post is sent. */
const publishableDraftSchema = z.object({
  title: z.string().trim().min(1, 'Write a title.'),
  body: z
    .string()
    .trim()
    .max(MAX_BODY_LENGTH, `Write up to ${MAX_BODY_LENGTH} characters.`),
});

/** A file chosen as the cover, with its address on the page while it's shown, or the saved one. */
type Cover = { file: File; url: string } | { imageId: string; url: string };

/** Kept so that publishing again after a failure doesn't upload the same file twice. */
type UploadedCover = { file: File; imageId: string };

/** The body editor starts again, empty, when the draft is discarded. */
type BodyEditorStart = { key: number; markdown: string };

/**
 * The post that `author` writes, or `editedPost` that they edit, kept as a draft on every change,
 * its preview, and publishing it. The cover isn't in the draft, and is uploaded only when the post
 * is published.
 */
export function usePostEditor(author: User, editedPost?: Post) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const draftSlot: DraftSlot = { userId: author.id, postId: editedPost?.id };
  const prefillForms = usePrefillForms();
  const newPostDraft = prefillForms ? SAMPLE_POST_DRAFT : EMPTY_DRAFT;
  const startingDraft = editedPost ? draftOf(editedPost) : newPostDraft;
  const startingCover = editedPost ? savedCoverOf(editedPost) : undefined;
  const [draft, setDraft] = useState<PostDraft>(() => loadDraft(draftSlot) ?? startingDraft);
  const [isDraftKept, setIsDraftKept] = useState(true);
  const [bodyEditorStart, setBodyEditorStart] = useState<BodyEditorStart>(() => ({
    key: 0,
    markdown: draft.body,
  }));
  const [wordCount, setWordCount] = useState(0);
  const [cover, setCover] = useState<Cover | undefined>(startingCover);
  const [errors, setErrors] = useState<PostFieldErrors>({});
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [previewedAt, setPreviewedAt] = useState<string>();
  const uploadedCover = useRef<UploadedCover>(undefined);
  const publishing = useMutation<PublishedPost, PublishFailure, string>({
    mutationFn: (idempotencyKey) => unwrapOrThrow(sendPost(idempotencyKey)),
    onSuccess: showPublishedPost,
    onError: showPublishFailure,
  });
  useEffect(keepDraft, [author.id, editedPost?.id, draft]);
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
    isEditing: editedPost !== undefined,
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
    setIsDraftKept(saveDraft(draftSlot, draft, startingDraft).isOk());
  }

  function releaseCoverUrl() {
    return () => {
      if (cover && 'file' in cover) URL.revokeObjectURL(cover.url);
    };
  }

  function currentDraftStatus(): DraftStatus {
    if (isUnchangedDraft(draft, startingDraft)) return 'empty';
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

  /**
   * A new post starts again empty, or as the sample post when forms are prefilled; an edited one
   * as it's saved.
   */
  function discard() {
    discardDraft(draftSlot);
    setDraft(startingDraft);
    setBodyEditorStart(({ key }) => ({ key: key + 1, markdown: startingDraft.body }));
    setCover(startingCover);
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
    publishing.mutate(idempotencyKeyOfDraft());
  }

  /**
   * The same for every attempt to publish the draft, also after a reload, so that the API publishes
   * it once when an answer is lost.
   */
  function idempotencyKeyOfDraft(): string {
    if (draft.idempotencyKey) return draft.idempotencyKey;

    const idempotencyKey = crypto.randomUUID();
    changeDraft({ idempotencyKey });
    return idempotencyKey;
  }

  function sendPost(idempotencyKey: string): ResultAsync<PublishedPost, PublishFailure> {
    return coverImageId().andThen((imageId) => {
      const fields = postFields(imageId);
      return withFreshAccessToken(() => saveOrPublish(fields, idempotencyKey));
    });
  }

  function saveOrPublish(
    fields: PostFields,
    idempotencyKey: string
  ): ResultAsync<PublishedPost, PublishFailure> {
    if (!editedPost) return publishPost(fields, idempotencyKey);

    return saveEditedPost(editedPost.id, fields).map((post) => ({ post, isReplayed: false }));
  }

  function coverImageId(): ResultAsync<string | null, PublishFailure> {
    if (!cover) return okAsync(null);
    if ('imageId' in cover) return okAsync(cover.imageId);
    const { file } = cover;
    if (uploadedCover.current?.file === file) return okAsync(uploadedCover.current.imageId);

    return withFreshAccessToken(() => uploadImageFile(file)).map(({ id }) => {
      uploadedCover.current = { file, imageId: id };
      return id;
    });
  }

  function postFields(coverImageId: string | null): PostFields {
    const { title, summary, body, tags, book, visibility } = draft;
    const bookKey = book?.openLibraryKey ?? null;

    return { title, summary, body, tags, bookKey, visibility, coverImageId };
  }

  function showPublishedPost({ post, isReplayed }: PublishedPost) {
    discardDraft(draftSlot);
    if (isReplayed) notify.info(ALREADY_PUBLISHED_MESSAGE);
    queryClient.invalidateQueries({ queryKey: feedKey(author.id) });
    navigate(`/posts/${post.id}`);
  }

  function showPublishFailure(error: PublishFailure) {
    // The API may have dropped the uploaded image, or it's already another post's cover.
    const isUploadedCoverUnusable =
      'code' in error && (error.code === 'IMAGE_IN_USE' || error.code === 'UNKNOWN_IMAGE');
    if (isUploadedCoverUnusable) uploadedCover.current = undefined;

    const feedback = publishFeedback(error);
    if (feedback.kind === 'fields') setErrors(feedback.errors);
    else notify.error(feedback.message);
  }
}

function draftOf({ title, summary, body, tags, book, visibility }: Post): PostDraft {
  return {
    title: title ?? '',
    summary: summary ?? '',
    body,
    tags: tags.map((tag) => tag.name),
    book,
    visibility,
  };
}

function savedCoverOf({ coverImage }: Post): Cover | undefined {
  return coverImage ? { imageId: coverImage.id, url: imageUrl(coverImage.id) } : undefined;
}
