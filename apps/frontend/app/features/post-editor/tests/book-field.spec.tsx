import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ok, okAsync, ResultAsync, type Result } from 'neverthrow';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CallError } from '~/api/errors';
import type { Book, SearchBooksError } from '~/api/generated';
import { findBooks } from '~/features/catalog/catalog.data';
import { BookField } from '../book-field';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/catalog/catalog.data');

const cleanCode: Book = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverUrl: null,
  area: 'architecture',
};

beforeEach(() => {
  vi.mocked(findBooks).mockReturnValue(okAsync([cleanCode]));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function BookFieldWithState({ initialBook }: { initialBook: Book | null }) {
  const [book, setBook] = useState(initialBook);

  return <BookField book={book} onChange={setBook} />;
}

function renderBookField(initialBook: Book | null = null) {
  render(<BookFieldWithState initialBook={initialBook} />);
}

describe('BookField', () => {
  test("suggests the books found for what is typed, with their authors and year", async () => {
    renderBookField();

    await userEvent.type(screen.getByRole('combobox', { name: 'In reference to:' }), 'clean cod');

    const option = await screen.findByRole('option', { name: /Clean Code/ });
    expect(option.textContent).toBe('Clean CodeRobert C. Martin, 2008');
    expect(findBooks).toHaveBeenLastCalledWith('clean cod');
  });

  test('shows that books are being searched for until they arrive', async () => {
    let finish!: (result: Result<Book[], SearchBooksError | CallError>) => void;
    vi.mocked(findBooks).mockReturnValue(new ResultAsync(new Promise((resolve) => (finish = resolve))));
    renderBookField();

    await userEvent.type(screen.getByRole('combobox', { name: 'In reference to:' }), 'clean');

    expect((await screen.findByRole('status')).textContent).toBe('Searching for books…');
    await waitFor(() => expect(findBooks).toHaveBeenCalled());
    await act(async () => finish(ok([cleanCode])));
    screen.getByRole('option', { name: /Clean Code/ });
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('shows the chosen book instead of the search', async () => {
    renderBookField();

    await userEvent.type(screen.getByRole('combobox', { name: 'In reference to:' }), 'clean');
    await userEvent.click(await screen.findByRole('option', { name: /Clean Code/ }));

    screen.getByText('Clean Code');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  test('brings the search back when the chosen book is removed', async () => {
    renderBookField(cleanCode);

    await userEvent.click(screen.getByRole('button', { name: 'Remove Clean Code' }));

    screen.getByRole('combobox', { name: 'In reference to:' });
  });
});
