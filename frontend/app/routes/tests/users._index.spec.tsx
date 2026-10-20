import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { errAsync, okAsync } from 'neverthrow';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Author, UserListItem } from '~/api/generated';
import { notify } from '~/components/notify';
import { fetchAuthor, findTags } from '~/features/catalog/catalog.data';
import { setUserFollowed } from '~/features/profile/profile.data';
import { fetchUsers } from '~/features/readers/readers.data';
import { renderWithSession } from '~/tests/render-with-session';
import { fakeSignedIn, fakeSignedOut } from '~/tests/session';
import UsersRoute from '../users._index';

vi.mock('~/features/auth/auth.data');
vi.mock('~/features/readers/readers.data');
vi.mock('~/features/catalog/catalog.data');
vi.mock('~/features/profile/profile.data');
vi.mock('~/components/notify');

const testing = { id: 5, name: 'Testing' };
const java = { id: 7, name: 'Java' };
const beck: Author = { id: 30, name: 'Kent Beck', openLibraryKey: 'OL239963A', topWork: null };

const maria: UserListItem = {
  user: { id: 8, name: 'maria' },
  bio: 'QA engineer turned developer.',
  avatar: null,
  interests: [java, testing],
  followedAuthors: [beck],
  followerCount: 4,
  followedByMe: false,
};

const petar: UserListItem = {
  user: { id: 9, name: 'petar' },
  bio: '',
  avatar: null,
  interests: [testing],
  followedAuthors: [],
  followerCount: 1,
  followedByMe: false,
};

beforeEach(() => {
  fakeSignedIn();
  vi.mocked(fetchUsers).mockReturnValue(okAsync({ users: [maria], nextOffset: null }));
  vi.mocked(findTags).mockReturnValue(okAsync([testing]));
  vi.mocked(fetchAuthor).mockReturnValue(okAsync(beck));
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function CurrentAddress() {
  const { pathname, search } = useLocation();
  const address = `${pathname}${search}`;

  return <p>At {address}</p>;
}

function renderReadersPage(url = '/users') {
  renderWithSession(
    <Routes>
      <Route
        path="/users"
        element={
          <>
            <UsersRoute />
            <CurrentAddress />
          </>
        }
      />
      <Route path="*" element={<CurrentAddress />} />
    </Routes>,
    url
  );
}

async function findReaderCard(name: string) {
  const link = await screen.findByRole('link', { name });
  const card = link.closest('article');
  if (card === null) throw new Error(`The reader "${name}" is not in a card`);
  return card;
}

describe('UsersRoute', () => {
  test('sends a signed-out visitor to the Log In tab, to come back after logging in', async () => {
    fakeSignedOut();

    renderReadersPage('/users?query=mar');

    await screen.findByText('At /register?tab=login&redirectTo=%2Fusers%3Fquery%3Dmar');
  });

  test('lists every other reader, with their followers, bio, interests and authors', async () => {
    renderReadersPage();

    const card = await findReaderCard('maria');
    const name = within(card).getByRole('link', { name: 'maria' });
    expect(name.getAttribute('href')).toBe('/users/8');
    within(card).getByText('4 followers');
    within(card).getByText('QA engineer turned developer.');
    const chips = within(card).getByRole('list', { name: 'Interests and authors' });
    expect(within(chips).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
      'Java',
      'Testing',
      'Kent Beck',
    ]);
    expect(fetchUsers).toHaveBeenCalledExactlyOnceWith({ match: 'exact', offset: 0 });
    expect(screen.queryByRole('heading', { name: 'Exact matches' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'See partial matches' })).toBeNull();
  });

  test('searches the names, and keeps the query in the address', async () => {
    renderReadersPage();

    const search = await screen.findByRole('searchbox', { name: 'Search readers by name' });
    await userEvent.type(search, ' mar {Enter}');

    await screen.findByText('At /users?query=mar');
    expect(fetchUsers).toHaveBeenLastCalledWith({ query: 'mar', match: 'exact', offset: 0 });
  });

  test('offers to clear the search when no name matches', async () => {
    vi.mocked(fetchUsers).mockReturnValue(okAsync({ users: [], nextOffset: null }));
    renderReadersPage('/users?query=zz');

    await screen.findByText('No readers match');
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search' }));

    await screen.findByText('At /users');
  });

  test('loads the next page of readers with Show more readers', async () => {
    vi.mocked(fetchUsers)
      .mockReturnValueOnce(okAsync({ users: [maria], nextOffset: 20 }))
      .mockReturnValueOnce(okAsync({ users: [petar], nextOffset: null }));
    renderReadersPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Show more readers' }));

    await findReaderCard('petar');
    expect(fetchUsers).toHaveBeenLastCalledWith({ match: 'exact', offset: 20 });
  });

  describe('with interests and authors', () => {
    const address = '/users?tag=testing&author=OL239963A';

    test('lists the exact matches by the id of each interest and the key of each author, the chosen ones first', async () => {
      renderReadersPage(address);

      const card = await findReaderCard('maria');
      screen.getByRole('heading', { name: 'Exact matches' });
      const chips = within(card).getByRole('list', { name: 'Interests and authors' });
      expect(within(chips).getAllByRole('listitem').map((chip) => chip.textContent)).toEqual([
        'Testing, chosen',
        'Kent Beck, chosen',
        'Java',
      ]);
      screen.getByRole('button', { name: 'Remove the author Kent Beck' });
      expect(fetchAuthor).toHaveBeenCalledWith('OL239963A');
      expect(fetchUsers).toHaveBeenCalledExactlyOnceWith({
        tagId: [5],
        authorKey: ['OL239963A'],
        match: 'exact',
        offset: 0,
      });
    });

    test('lists the partial matches under the exact ones after See partial matches', async () => {
      vi.mocked(fetchUsers)
        .mockReturnValueOnce(okAsync({ users: [maria], nextOffset: null }))
        .mockReturnValueOnce(okAsync({ users: [petar], nextOffset: null }));
      renderReadersPage(address);

      await userEvent.click(await screen.findByRole('button', { name: 'See partial matches' }));

      const partial = await screen.findByRole('region', { name: 'Partial matches' });
      await within(partial).findByRole('link', { name: 'petar' });
      expect(fetchUsers).toHaveBeenLastCalledWith({
        tagId: [5],
        authorKey: ['OL239963A'],
        match: 'partial',
        offset: 0,
      });
      expect(screen.queryByRole('button', { name: 'See partial matches' })).toBeNull();
    });

    test('offers the partial matches only once every exact match is shown', async () => {
      vi.mocked(fetchUsers).mockReturnValue(okAsync({ users: [maria], nextOffset: 20 }));

      renderReadersPage(address);

      await screen.findByRole('button', { name: 'Show more readers' });
      expect(screen.queryByRole('button', { name: 'See partial matches' })).toBeNull();
    });

    test('says that no reader has every one of them', async () => {
      vi.mocked(fetchUsers).mockReturnValue(okAsync({ users: [], nextOffset: null }));

      renderReadersPage(address);

      await screen.findByText('No reader has every interest and author chosen.');
      screen.getByRole('button', { name: 'See partial matches' });
    });

    test('removes an interest from the address', async () => {
      renderReadersPage(address);

      await userEvent.click(
        await screen.findByRole('button', { name: 'Remove the interest testing' })
      );

      await screen.findByText('At /users?author=OL239963A');
    });
  });

  describe('Follow', () => {
    test("follows a reader from their card, and counts them among the reader's followers", async () => {
      vi.mocked(setUserFollowed).mockReturnValue(okAsync(undefined));
      renderReadersPage();

      const card = await findReaderCard('maria');
      await userEvent.click(within(card).getByRole('button', { name: 'Follow' }));

      await within(card).findByRole('button', { name: 'Following' });
      within(card).getByText('5 followers');
      expect(setUserFollowed).toHaveBeenCalledExactlyOnceWith(8, true);
    });

    test('shows the reader as not followed again when the API refuses the follow', async () => {
      vi.mocked(setUserFollowed).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));
      renderReadersPage();

      const card = await findReaderCard('maria');
      await userEvent.click(within(card).getByRole('button', { name: 'Follow' }));

      await vi.waitFor(() => expect(notify.error).toHaveBeenCalled());
      within(card).getByRole('button', { name: 'Follow' });
      within(card).getByText('4 followers');
    });
  });

  test('shows an error when the readers fail to load', async () => {
    vi.mocked(fetchUsers).mockReturnValue(errAsync({ type: 'NETWORK_ERROR' }));

    renderReadersPage();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe("Can't reach the server. Check your connection.");
  });
});
