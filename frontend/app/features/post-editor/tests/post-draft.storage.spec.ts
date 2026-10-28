import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  discardDraft,
  EMPTY_DRAFT,
  isUnchangedDraft,
  loadDraft,
  loadDraftCoverFile,
  saveDraft,
  saveDraftCoverFile,
  type PostDraft,
} from '../post-draft.storage';

const draft: PostDraft = {
  title: 'Finished Clean Code',
  summary: 'The chapter on names changed how I review code.',
  body: '## Names\n\nThey take **time**.',
  tags: ['Software engineering'],
  book: {
    openLibraryKey: 'OL17618370W',
    title: 'Clean Code',
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverUrl: null,
    area: 'architecture',
  },
  visibility: 'private',
  cover: { type: 'file' },
};

const coverFile = new File([new Uint8Array([137, 80, 78, 71])], 'cover.png', { type: 'image/png' });

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('post drafts', () => {
  test('loads the draft that was saved', () => {
    saveDraft({ userId: 1 }, draft);

    expect(loadDraft({ userId: 1 })).toEqual(draft);
  });

  test('keeps the idempotency key of a draft that was sent', () => {
    const idempotencyKey = '8e03978e-40d5-43e8-bc93-6894a57f9324';

    saveDraft({ userId: 1 }, { ...draft, idempotencyKey });

    expect(loadDraft({ userId: 1 })?.idempotencyKey).toBe(idempotencyKey);
  });

  test('keeps a draft for each user', () => {
    saveDraft({ userId: 1 }, draft);

    expect(loadDraft({ userId: 2 })).toBeUndefined();
  });

  test('forgets the draft once nothing is in it but spaces', () => {
    saveDraft({ userId: 1 }, draft);

    saveDraft({ userId: 1 }, { ...EMPTY_DRAFT, title: '  ', body: '\n' });

    expect(localStorage.getItem('post-draft:1')).toBeNull();
  });

  test('keeps a draft whose only change is the visibility', () => {
    saveDraft({ userId: 1 }, { ...EMPTY_DRAFT, visibility: 'followers' });

    expect(loadDraft({ userId: 1 })?.visibility).toBe('followers');
  });

  test('gives a draft kept before drafts had a cover the cover of the post it edits', () => {
    const { cover: _cover, ...draftWithoutCover } = draft;
    localStorage.setItem('post-draft:1:101', JSON.stringify(draftWithoutCover));
    const savedPost: PostDraft = {
      ...draft,
      cover: { type: 'image', imageId: '3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b' },
    };

    const loaded = loadDraft({ userId: 1, postId: 101 }, savedPost);

    expect(loaded).toEqual({ ...draft, cover: savedPost.cover });
  });

  test("keeps the draft of an edit apart from the user's new post", () => {
    saveDraft({ userId: 1, postId: 101 }, draft, EMPTY_DRAFT);

    expect(loadDraft({ userId: 1, postId: 101 })).toEqual(draft);
    expect(loadDraft({ userId: 1 })).toBeUndefined();
  });

  test('forgets the draft of an edit once it is back to the saved post', () => {
    const savedPost: PostDraft = { ...draft, title: 'Halfway through Clean Code' };
    saveDraft({ userId: 1, postId: 101 }, draft, savedPost);

    saveDraft({ userId: 1, postId: 101 }, savedPost, savedPost);

    expect(localStorage.getItem('post-draft:1:101')).toBeNull();
  });

  test('forgets a discarded draft', () => {
    saveDraft({ userId: 1 }, draft);

    discardDraft({ userId: 1 });

    expect(loadDraft({ userId: 1 })).toBeUndefined();
  });

  test('keeps the file chosen as the cover', async () => {
    await saveDraftCoverFile({ userId: 1 }, coverFile);

    const file = await loadDraftCoverFile({ userId: 1 });

    expect({ name: file?.name, type: file?.type, bytes: await file?.bytes() }).toEqual({
      name: 'cover.png',
      type: 'image/png',
      bytes: new Uint8Array([137, 80, 78, 71]),
    });
  });

  test("keeps the cover file of an edit apart from the user's new post", async () => {
    await saveDraftCoverFile({ userId: 1, postId: 101 }, coverFile);

    expect(await loadDraftCoverFile({ userId: 1 })).toBeUndefined();
  });

  test('forgets the cover file of a discarded draft', async () => {
    saveDraft({ userId: 1 }, draft);
    await saveDraftCoverFile({ userId: 1 }, coverFile);

    discardDraft({ userId: 1 });

    expect(await loadDraftCoverFile({ userId: 1 })).toBeUndefined();
  });

  test('returns STORAGE_UNAVAILABLE when the browser refuses to store the cover file', async () => {
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    const result = await saveDraftCoverFile({ userId: 1 }, coverFile);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'STORAGE_UNAVAILABLE' });
  });

  test('counts a tag whose name differs only in case and spaces as unchanged', () => {
    const start: PostDraft = { ...draft, tags: ['software engineering'] };

    expect(isUnchangedDraft({ ...draft, tags: [' Software  Engineering '] }, start)).toBe(true);
  });

  test('counts another uploaded cover as a change', () => {
    const start: PostDraft = { ...draft, cover: { type: 'image', imageId: '3f1c2a9e-6b7d-4e8f-9a0b-1c2d3e4f5a6b' } };
    const changed: PostDraft = { ...draft, cover: { type: 'image', imageId: '9d2e7c41-5a3b-4f6e-8c1d-2b3a4c5d6e7f' } };

    expect(isUnchangedDraft(changed, start)).toBe(false);
  });

  test.each([
    ['text that is no JSON', '{"title":'],
    ['JSON of another shape', '{"title":42}'],
  ])('loads no draft from %s', (_case, stored) => {
    localStorage.setItem('post-draft:1', stored);

    expect(loadDraft({ userId: 1 })).toBeUndefined();
  });

  test('returns STORAGE_UNAVAILABLE when the browser refuses to store the draft', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    const result = saveDraft({ userId: 1 }, draft);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'STORAGE_UNAVAILABLE' });
  });

  test('loads no draft when the browser refuses to read its storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Access is denied.', 'SecurityError');
    });

    expect(loadDraft({ userId: 1 })).toBeUndefined();
  });
});
