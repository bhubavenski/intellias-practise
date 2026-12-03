import { del, get, set } from 'idb-keyval';
import { ok, Result, ResultAsync } from 'neverthrow';
import { z } from 'zod';
import type { Book, BookArea, PostChanges, Visibility } from '~/api/generated';
import { normalizeTagName } from '~/features/catalog/tag-names';

const bookSchema = z.object({
  openLibraryKey: z.string(),
  title: z.string(),
  authorNames: z.array(z.string()),
  firstPublishYear: z.number().nullable(),
  coverUrl: z.string().nullable(),
  area: z.enum([
    'languages',
    'frontend',
    'backend',
    'mobile',
    'databases',
    'security',
    'devops',
    'architecture',
    'testing',
    'algorithms',
    'ai',
  ]) satisfies z.ZodType<BookArea>,
}) satisfies z.ZodType<Book>;

const draftCoverSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none') }),
  z.object({ type: z.literal('file') }),
  z.object({ type: z.literal('image'), imageId: z.uuid() }),
]);

const postDraftSchema = z.object({
  title: z.string(),
  summary: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  book: bookSchema.nullable(),
  visibility: z.enum(['public', 'followers', 'private']) satisfies z.ZodType<Visibility>,
  cover: draftCoverSchema,
  /** Made when the draft is first sent, and sent with every attempt, so that it's published once. */
  idempotencyKey: z.uuid().optional(),
});

/** Drafts kept before drafts had a cover have none. */
const storedDraftSchema = postDraftSchema.extend({ cover: draftCoverSchema.optional() });

export const EMPTY_DRAFT: PostDraft = {
  title: '',
  summary: '',
  body: '',
  tags: [],
  book: null,
  visibility: 'public',
  cover: { type: 'none' },
};

const storedCoverFileSchema = z.object({
  name: z.string(),
  type: z.string(),
  // Not `instanceof`: an ArrayBuffer that IndexedDB copies may come from another realm, as in tests.
  bytes: z.custom<ArrayBuffer>(
    (value) => Object.prototype.toString.call(value) === '[object ArrayBuffer]'
  ),
});

const storageUnavailable = (): DraftStorageError => ({ type: 'STORAGE_UNAVAILABLE' });

const getItem = Result.fromThrowable((key: string) => localStorage.getItem(key), storageUnavailable);
const setItem = Result.fromThrowable(
  (key: string, value: string) => localStorage.setItem(key, value),
  storageUnavailable
);
const removeItem = Result.fromThrowable(
  (key: string) => localStorage.removeItem(key),
  storageUnavailable
);
const parseJson = Result.fromThrowable((text: string): unknown => JSON.parse(text), storageUnavailable);

/**
 * The draft of the slot, or none when there's none to restore or it can't be read. A draft kept
 * without a cover keeps the cover of `start`, where its writing began.
 */
export function loadDraft(slot: DraftSlot, start: PostDraft = EMPTY_DRAFT): PostDraft | undefined {
  return getItem(draftKey(slot))
    .andThen((text) => (text === null ? ok(undefined) : parseJson(text)))
    .map((json) => storedDraftSchema.safeParse(json).data)
    .map((stored) => stored && { ...stored, cover: stored.cover ?? start.cover })
    .unwrapOr(undefined);
}

/** Keeps the draft, or forgets it once it's back to `start`, where its writing began. */
export function saveDraft(
  slot: DraftSlot,
  draft: PostDraft,
  start: PostDraft = EMPTY_DRAFT
): Result<void, DraftStorageError> {
  if (isUnchangedDraft(draft, start)) return discardDraft(slot);

  return setItem(draftKey(slot), JSON.stringify(draft));
}

/** Forgets the draft and its cover file. */
export function discardDraft(slot: DraftSlot): Result<void, DraftStorageError> {
  discardDraftCoverFile(slot);
  return removeItem(draftKey(slot));
}

/** Keeps the file chosen as the cover in IndexedDB, since `localStorage` holds only text. */
export function saveDraftCoverFile(
  slot: DraftSlot,
  file: File
): ResultAsync<void, DraftStorageError> {
  return ResultAsync.fromPromise(file.arrayBuffer(), storageUnavailable).andThen((bytes) =>
    ResultAsync.fromPromise(
      set(draftKey(slot), { name: file.name, type: file.type, bytes }),
      storageUnavailable
    )
  );
}

/** The cover file of the draft, or none when there's none to restore or it can't be read. */
export function loadDraftCoverFile(slot: DraftSlot): Promise<File | undefined> {
  return ResultAsync.fromPromise(get(draftKey(slot)), storageUnavailable)
    .map((stored) => storedCoverFileSchema.safeParse(stored).data)
    .map((stored) => stored && new File([stored.bytes], stored.name, { type: stored.type }))
    .unwrapOr(undefined);
}

/**
 * A cover file left behind when this fails is never shown: only a draft whose cover is a `file`
 * reads it, and choosing the next file replaces it.
 */
export function discardDraftCoverFile(slot: DraftSlot): ResultAsync<void, DraftStorageError> {
  return ResultAsync.fromPromise(del(draftKey(slot)), storageUnavailable);
}

/** Spaces around the text, and the case of a tag's name, don't count as a change, as for the API. */
export function isUnchangedDraft(draft: PostDraft, start: PostDraft): boolean {
  return (
    draft.title.trim() === start.title.trim() &&
    draft.summary.trim() === start.summary.trim() &&
    draft.body.trim() === start.body.trim() &&
    tagsKey(draft.tags) === tagsKey(start.tags) &&
    draft.book?.openLibraryKey === start.book?.openLibraryKey &&
    draft.visibility === start.visibility &&
    coverKey(draft.cover) === coverKey(start.cover)
  );
}

/**
 * The fields of `draft` that differ from `start`, as the API takes them, compared as
 * `isUnchangedDraft` compares them. A cover file that isn't uploaded yet counts as no cover.
 */
export function changesOf(draft: PostDraft, start: PostDraft): PostChanges {
  const changes: PostChanges = {};
  if (draft.title.trim() !== start.title.trim()) changes.title = draft.title;
  if (draft.summary.trim() !== start.summary.trim()) changes.summary = draft.summary;
  if (draft.body.trim() !== start.body.trim()) changes.body = draft.body;
  if (tagsKey(draft.tags) !== tagsKey(start.tags)) changes.tags = draft.tags;
  if (draft.book?.openLibraryKey !== start.book?.openLibraryKey) {
    changes.bookKey = draft.book?.openLibraryKey ?? null;
  }
  if (draft.visibility !== start.visibility) changes.visibility = draft.visibility;
  if (coverKey(draft.cover) !== coverKey(start.cover)) {
    changes.coverImageId = draft.cover.type === 'image' ? draft.cover.imageId : null;
  }
  return changes;
}

function tagsKey(tags: string[]): string {
  return tags.map(normalizeTagName).join('\n');
}

function coverKey(cover: DraftCover): string {
  return cover.type === 'image' ? cover.imageId : cover.type;
}

/**
 * Each user on the browser has a draft of their own for a new post, and one for each edit. The
 * draft's cover file is kept under the same key in IndexedDB.
 */
function draftKey({ userId, postId }: DraftSlot) {
  return postId === undefined ? `post-draft:${userId}` : `post-draft:${userId}:${postId}`;
}

/**
 * A `file` is chosen on this browser and not uploaded yet: the file itself is kept apart, by
 * `saveDraftCoverFile`. An `image` is already uploaded.
 */
export type DraftCover = z.infer<typeof draftCoverSchema>;

/** A post as its author is writing it. */
export type PostDraft = z.infer<typeof postDraftSchema>;

/** The browser keeps no site data, e.g. in a private window, or its storage is full. */
export type DraftStorageError = { type: 'STORAGE_UNAVAILABLE' };

/** Where a draft is kept: a new post's, or the edit of the post with `postId`. */
export type DraftSlot = { userId: number; postId?: number };
