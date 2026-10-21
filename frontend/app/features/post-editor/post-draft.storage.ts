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

/** The user's draft, or none when there's none to restore or it can't be read. */
export function loadDraft(userId: number): PostDraft | undefined {
  return getItem(draftKey(userId))
    .andThen((text) => (text === null ? ok(undefined) : parseJson(text)))
    .map((json) => postDraftSchema.safeParse(json).data)
    .unwrapOr(undefined);
}

/** Keeps the user's draft, or forgets it once there's nothing in it. */
export function saveDraft(userId: number, draft: PostDraft): Result<void, DraftStorageError> {
  if (isEmptyDraft(draft)) return discardDraft(userId);

  return setItem(draftKey(userId), JSON.stringify(draft));
}

export function discardDraft(userId: number): Result<void, DraftStorageError> {
  return removeItem(draftKey(userId));
}

export function isEmptyDraft({ title, summary, body, tags, book }: PostDraft): boolean {
  return title.trim() === '' && summary.trim() === '' && body.trim() === '' && tags.length === 0 && !book;
}

/** Each user on the browser has a draft of their own. */
function draftKey(userId: number) {
  return `post-draft:${userId}`;
}
