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
  changesOf,
  discardDraft,
  discardDraftCoverFile,
  EMPTY_DRAFT,
  isUnchangedDraft,
  loadDraft,
  loadDraftCoverFile,
  saveDraft,
  saveDraftCoverFile,
  type DraftCover,
  type DraftSlot,
  type PostDraft,
} from './post-draft.storage';
import { publishFeedback, type PostFieldErrors, type PublishFailure } from './publish-feedback';

export const MAX_BODY_LENGTH = 10000;

const ALREADY_PUBLISHED_MESSAGE = 'Your earlier try already published this post.';

const CHANGES_NOT_PUBLISHED_MESSAGE =
  'Your earlier try already published this post, without the changes you made after it. ' +
  'Choose Save to add them, or Discard changes to keep the post as it was published.';

/** What the API would refuse, checked before the post is sent. */
const publishableDraftSchema = z.object({
  title: z.string().trim().min(1, 'Write a title.'),
  body: z
    .string()
    .trim()
    .max(MAX_BODY_LENGTH, `Write up to ${MAX_BODY_LENGTH} characters.`),
});

/**
 * The post that `author` writes, or `editedPost` that they edit, kept as a draft on every change,
 * its preview, and publishing it. The cover is uploaded only when the post is published; until
 * then a chosen file is kept in the browser.
 */
export function usePostEditor(author: User, editedPost?: Post) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const draftSlot: DraftSlot = { userId: author.id, postId: editedPost?.id };
  const prefillForms = usePrefillForms();
  const newPostDraft = prefillForms ? SAMPLE_POST_DRAFT : EMPTY_DRAFT;
  const startingDraft = editedPost ? draftOf(editedPost) : newPostDraft;
  const startingCover = shownCoverOf(startingDraft.cover);
  const [draft, setDraft] = useState<PostDraft>(
    () => loadDraft(draftSlot, startingDraft) ?? startingDraft
  );
  const [isDraftKept, setIsDraftKept] = useState(true);
  const [isCoverFileKept, setIsCoverFileKept] = useState(true);
  const [bodyEditorStart, setBodyEditorStart] = useState<BodyEditorStart>(() => ({
    key: 0,
    markdown: draft.body,
  }));
  const [wordCount, setWordCount] = useState(0);
  const [cover, setCover] = useState<Cover | undefined>(() => shownCoverOf(draft.cover));
  const [errors, setErrors] = useState<PostFieldErrors>({});
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [previewedAt, setPreviewedAt] = useState<string>();
  const uploadedCover = useRef<UploadedCover>(undefined);
  // Counts the covers chosen or removed on the page, so that IndexedDB's late answer about an
  // earlier one changes nothing.
  const coverChoice = useRef(0);
  const publishing = useMutation<SentPost, PublishFailure, string>({
    mutationFn: (idempotencyKey) => unwrapOrThrow(sendPost(idempotencyKey)),
    onSuccess: showPublishedPost,
    onError: showPublishFailure,
  });
  useEffect(keepDraft, [author.id, editedPost?.id, draft]);
  useEffect(restoreCoverFile, []);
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

  function restoreCoverFile() {
    if (draft.cover.type !== 'file') return;

    const choice = coverChoice.current;
    loadDraftCoverFile(draftSlot).then((file) => {
      if (choice !== coverChoice.current) return;
      if (file) setCover({ file, url: URL.createObjectURL(file) });
      else changeDraft({ cover: startingDraft.cover });
    });
  }

  function releaseCoverUrl() {
    return () => {
      if (cover && 'file' in cover) URL.revokeObjectURL(cover.url);
    };
  }

  /** A cover file that isn't kept shows even when nothing else changed, as it isn't in the draft. */
  function currentDraftStatus(): DraftStatus {
    const isEmpty = isUnchangedDraft(draft, startingDraft);
    if (!isEmpty && !isDraftKept) return 'not-saved';
    if (!isCoverFileKept) return 'cover-not-saved';
    return isEmpty ? 'empty' : 'saved';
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

  /** The draft names the file as its cover once the file is kept, so that it's there to restore. */
  function chooseCover(file: File) {
    const error = coverFileError(file);
    setErrors(({ cover: _cover, ...others }) => (error ? { ...others, cover: error } : others));
    if (error) return;

    const choice = ++coverChoice.current;
    setCover({ file, url: URL.createObjectURL(file) });
    saveDraftCoverFile(draftSlot, file).match(
      () => {
        if (choice !== coverChoice.current) return;
        changeDraft({ cover: { type: 'file' } });
        setIsCoverFileKept(true);
      },
      () => {
        if (choice === coverChoice.current) setIsCoverFileKept(false);
      }
    );
  }

  function removeCover() {
    coverChoice.current++;
    setCover(undefined);
    changeDraft({ cover: { type: 'none' } });
    discardDraftCoverFile(draftSlot);
    setIsCoverFileKept(true);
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
    coverChoice.current++;
    discardDraft(draftSlot);
    setIsCoverFileKept(true);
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

  function sendPost(idempotencyKey: string): ResultAsync<SentPost, PublishFailure> {
    return coverImageId().andThen((imageId) => {
      const sentCover: DraftCover = imageId ? { type: 'image', imageId } : { type: 'none' };
      const sentDraft = { ...draft, cover: sentCover };

      return withFreshAccessToken(() => saveOrPublish(sentDraft, idempotencyKey)).map(
        (published) => ({ ...published, sentDraft })
      );
    });
  }

  /** An edit sends only the fields that differ from the post as it was when the editor opened. */
  function saveOrPublish(
    sentDraft: PostDraft,
    idempotencyKey: string
  ): ResultAsync<PublishedPost, PublishFailure> {
    if (!editedPost) return publishPost(postFieldsOf(sentDraft), idempotencyKey);

    const changes = changesOf(sentDraft, startingDraft);
    return saveEditedPost(editedPost.id, changes).map((post) => ({ post, isReplayed: false }));
  }

  function coverImageId(): ResultAsync<string | null, PublishFailure> {
    if (!cover) return okAsync(null);
    if ('imageId' in cover) return okAsync(cover.imageId);
    const { file } = cover;
    if (uploadedCover.current?.file === file) return okAsync(uploadedCover.current.imageId);

    const choice = coverChoice.current;
    return withFreshAccessToken(() => uploadImageFile(file)).map(({ id }) => {
      uploadedCover.current = { file, imageId: id };
      if (choice === coverChoice.current) keepUploadedCover(id);
      return id;
    });
  }

  /** The draft keeps the uploaded cover's id, so that it isn't uploaded again after a reload. */
  function keepUploadedCover(imageId: string) {
    changeDraft({ cover: { type: 'image', imageId } });
    discardDraftCoverFile(draftSlot);
    setIsCoverFileKept(true);
  }

  function showPublishedPost({ post, isReplayed, sentDraft }: SentPost) {
    discardDraft(draftSlot);
    queryClient.invalidateQueries({ queryKey: feedKey(author.id) });
    if (isReplayed && !isUnchangedDraft(sentDraft, draftOf(post))) {
      editPublishedPostWithChanges(post, sentDraft);
      return;
    }

    if (isReplayed) notify.info(ALREADY_PUBLISHED_MESSAGE);
    navigate(`/posts/${post.id}`);
  }

  /**
   * An earlier attempt published the post before the author changed it. The changes become the
   * draft of its edit, so that they're neither lost nor published as a second post.
   */
  function editPublishedPostWithChanges(post: Post, changes: PostDraft) {
    const { idempotencyKey: _idempotencyKey, ...draftOfEdit } = changes;
    saveDraft({ userId: author.id, postId: post.id }, draftOfEdit, draftOf(post));
    notify.warning(CHANGES_NOT_PUBLISHED_MESSAGE);
    navigate(`/posts/${post.id}/edit`);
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

function draftOf({ title, summary, body, tags, book, visibility, coverImage }: Post): PostDraft {
  return {
    title: title ?? '',
    summary: summary ?? '',
    body,
    tags: tags.map((tag) => tag.name),
    book,
    visibility,
    cover: coverImage ? { type: 'image', imageId: coverImage.id } : { type: 'none' },
  };
}

function postFieldsOf(draft: PostDraft): PostFields {
  const { title, summary, body, tags, book, visibility, cover } = draft;
  const bookKey = book?.openLibraryKey ?? null;
  const coverImageId = cover.type === 'image' ? cover.imageId : null;

  return { title, summary, body, tags, bookKey, visibility, coverImageId };
}

/** A cover file kept in the browser shows once it's read, after the page opens. */
function shownCoverOf(cover: DraftCover): Cover | undefined {
  if (cover.type !== 'image') return undefined;
  return { imageId: cover.imageId, url: imageUrl(cover.imageId) };
}

/** A file chosen as the cover, with its address on the page while it's shown, or the saved one. */
type Cover = { file: File; url: string } | { imageId: string; url: string };

/** Kept so that publishing again after a failure doesn't upload the same file twice. */
type UploadedCover = { file: File; imageId: string };

/** `sentDraft` is the draft as this attempt sent it, with its cover as the image id it sent. */
type SentPost = PublishedPost & { sentDraft: PostDraft };

/** The body editor starts again, empty, when the draft is discarded. */
type BodyEditorStart = { key: number; markdown: string };
