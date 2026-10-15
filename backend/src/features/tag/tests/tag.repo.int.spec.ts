import { describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { userRepo } from '../../user/index.ts';
import { tagRepo } from '../tag.repo.ts';

async function createTags(names: string[]) {
  return (await tagRepo.findOrCreateByNames(names))._unsafeUnwrap();
}

async function searchNames(query: string, limit = 10) {
  const found = (await tagRepo.search(query, limit))._unsafeUnwrap();
  return found.map((tag) => tag.name);
}

describe('findOrCreateByNames', () => {
  test('creates a tag for each new name, in the names’ order', async () => {
    const tags = await createTags(['Law', 'Software Architecture']);

    expect(tags).toEqual([
      { id: expect.any(Number), name: 'Law' },
      { id: expect.any(Number), name: 'Software Architecture' },
    ]);
  });

  test.each([
    { first: 'Law', again: ' law ' },
    { first: 'Право', again: 'право' },
    { first: 'Domain-Driven Design', again: 'domain-driven   DESIGN' },
  ])(
    'keeps one tag, spelled as first written, for "$first" and "$again"',
    async ({ first, again }) => {
      const [created] = await createTags([first]);

      const [found] = await createTags([again]);

      expect(found).toEqual(created);
    }
  );

  test('returns the same tag for each name that matches it', async () => {
    const tags = await createTags(['Law', 'Ethics', 'law']);

    expect(tags.map((tag) => tag.name)).toEqual(['Law', 'Ethics', 'Law']);
  });

  test('returns no tags for no names', async () => {
    expect(await createTags([])).toEqual([]);
  });
});

describe('search', () => {
  test('finds a tag by part of a word in its name', async () => {
    await createTags(['Software Architecture', 'Law']);

    expect(await searchNames('architec')).toEqual(['Software Architecture']);
  });

  test('finds "Software Architecture" from the misspelled "arhitecture"', async () => {
    await createTags(['Software Architecture', 'Law']);

    expect(await searchNames('arhitecture')).toEqual(['Software Architecture']);
  });

  test('orders the exact match, then names starting with the query, then the rest', async () => {
    await createTags(['International Law', 'Law of Contracts', 'Law']);

    expect(await searchNames('law')).toEqual(['Law', 'Law of Contracts', 'International Law']);
  });

  test('puts the tag more users have first among equal ones', async () => {
    const [europe, roman] = await createTags(['European Law', 'Roman Law']);
    const users = await Promise.all(
      ['ivan', 'maria'].map(async (name) =>
        (await userRepo.create(makeNewUser(name)))._unsafeUnwrap()
      )
    );
    await db
      .insertInto('user_tag_xref')
      .values(users.map((user) => ({ userId: user.id, tagId: roman!.id, position: 0 })))
      .execute();

    expect(await searchNames('law')).toEqual([roman!.name, europe!.name]);
  });

  test('returns at most `limit` tags', async () => {
    await createTags(['Law', 'Law of Contracts', 'International Law']);

    expect(await searchNames('law', 2)).toEqual(['Law', 'Law of Contracts']);
  });

  test('matches % and _ in the query as themselves', async () => {
    await createTags(['100% Rust', '1000 Rust', 'snake_case', 'Excel']);

    expect(await searchNames('0%')).toEqual(['100% Rust']);
    expect(await searchNames('e_c')).toEqual(['snake_case']);
  });
});
