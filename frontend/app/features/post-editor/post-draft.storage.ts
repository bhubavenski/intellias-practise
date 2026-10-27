import { ok, Result } from 'neverthrow';
import { z } from 'zod';
import type { Book, BookArea, Visibility } from '~/api/generated';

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

const postDraftSchema = z.object({
  title: z.string(),
  summary: z.string(),
  body: z.string(),
  tags: z.array(z.string()),
  book: bookSchema.nullable(),
  visibility: z.enum(['public', 'followers', 'private']) satisfies z.ZodType<Visibility>,
  /** Made when the draft is first sent, and sent with every attempt, so that it's published once. */
  idempotencyKey: z.uuid().optional(),
});

/** A post as its author is writing it. The cover isn't kept: it's a file the page can't store. */
export type PostDraft = z.infer<typeof postDraftSchema>;

/** The browser keeps no site data, e.g. in a private window, or its storage is full. */
export type DraftStorageError = { type: 'STORAGE_UNAVAILABLE' };

export const EMPTY_DRAFT: PostDraft = {
  title: '',
  summary: '',
  body: '',
  tags: [],
  book: null,
  visibility: 'public',
};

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

/** Where a draft is kept: a new post's, or the edit of the post with `postId`. */
export type DraftSlot = { userId: number; postId?: number };

/** The draft of the slot, or none when there's none to restore or it can't be read. */
export function loadDraft(slot: DraftSlot): PostDraft | undefined {
  return getItem(draftKey(slot))
    .andThen((text) => (text === null ? ok(undefined) : parseJson(text)))
    .map((json) => postDraftSchema.safeParse(json).data)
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

export function discardDraft(slot: DraftSlot): Result<void, DraftStorageError> {
  return removeItem(draftKey(slot));
}

/** Spaces around the text don't count as a change. */
export function isUnchangedDraft(draft: PostDraft, start: PostDraft): boolean {
  return (
    draft.title.trim() === start.title.trim() &&
    draft.summary.trim() === start.summary.trim() &&
    draft.body.trim() === start.body.trim() &&
    draft.tags.join('\n') === start.tags.join('\n') &&
    draft.book?.openLibraryKey === start.book?.openLibraryKey &&
    draft.visibility === start.visibility
  );
}

/** Each user on the browser has a draft of their own for a new post, and one for each edit. */
function draftKey({ userId, postId }: DraftSlot) {
  return postId === undefined ? `post-draft:${userId}` : `post-draft:${userId}:${postId}`;
}
