import { afterEach, describe, expect, test, vi } from 'vitest';
import { discardDraft, EMPTY_DRAFT, loadDraft, saveDraft, type PostDraft } from '../post-draft.storage';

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
};

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('post drafts', () => {
  test('loads the draft that was saved', () => {
    saveDraft(1, draft);

    expect(loadDraft(1)).toEqual(draft);
  });

  test('keeps a draft for each user', () => {
    saveDraft(1, draft);

    expect(loadDraft(2)).toBeUndefined();
  });

  test('forgets the draft once nothing is in it', () => {
    saveDraft(1, draft);

    saveDraft(1, { ...EMPTY_DRAFT, visibility: 'private' });

    expect(localStorage.getItem('post-draft:1')).toBeNull();
  });

  test('forgets a discarded draft', () => {
    saveDraft(1, draft);

    discardDraft(1);

    expect(loadDraft(1)).toBeUndefined();
  });

  test.each([
    ['text that is no JSON', '{"title":'],
    ['JSON of another shape', '{"title":42}'],
  ])('loads no draft from %s', (_case, stored) => {
    localStorage.setItem('post-draft:1', stored);

    expect(loadDraft(1)).toBeUndefined();
  });

  test('returns STORAGE_UNAVAILABLE when the browser refuses to store the draft', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    const result = saveDraft(1, draft);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'STORAGE_UNAVAILABLE' });
  });

  test('loads no draft when the browser refuses to read its storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Access is denied.', 'SecurityError');
    });

    expect(loadDraft(1)).toBeUndefined();
  });
});
