import { okAsync } from 'neverthrow';
import type { BackendClient, UserWithInterests } from '../src/features/backend-client/index.ts';

/**
 * The backend's internal routes over users and tags that it keeps in memory, so that no test needs
 * the backend. `addUser` puts a user in it, and the tags get ids in the order they're first asked
 * for. The copies of the books and the authors it saves are in `savedBooks` and `savedAuthors`.
 */
export function createFakeBackendClient() {
  const users = new Map<number, UserWithInterests>();
  const tagIds = new Map<string, number>();
  const tagNames = new Map<number, string>();
  const savedBooks: Parameters<BackendClient['saveBookCopies']>[0] = [];
  const savedAuthors: Parameters<BackendClient['saveAuthorCopies']>[0] = [];

  const backendClient = {
    getUsersBy(lookup) {
      const found = [...users.values()].filter(
        (user) => lookup.userIds.includes(user.id) || lookup.names.includes(user.name)
      );
      return okAsync(found.sort((a, b) => a.name.localeCompare(b.name)));
    },

    findOrCreateTags(names) {
      const tags = new Map<number, string>();
      for (const name of names) {
        const normalized = name.replace(/\s+/g, ' ').trim().toLowerCase();
        let tagId = tagIds.get(normalized);
        if (tagId === undefined) {
          tagId = tagIds.size + 1;
          tagIds.set(normalized, tagId);
          tagNames.set(tagId, name.replace(/\s+/g, ' ').trim());
        }
        tags.set(tagId, tagNames.get(tagId)!);
      }
      return okAsync([...tags].map(([id, name]) => ({ id, name })));
    },

    saveBookCopies(books) {
      savedBooks.push(...books);
      return okAsync(undefined);
    },

    saveAuthorCopies(authors) {
      savedAuthors.push(...authors);
      return okAsync(undefined);
    },
  } satisfies BackendClient;

  return {
    ...backendClient,
    savedBooks,
    savedAuthors,

    addUser(user: UserWithInterests): void {
      users.set(user.id, user);
    },
  };
}

export type FakeBackendClient = ReturnType<typeof createFakeBackendClient>;
