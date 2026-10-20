import { beforeEach, describe, expect, test } from 'vitest';
import { insertAuthors } from '../../../../test/authors.ts';
import { makeNewUser } from '../../../../test/users.ts';
import type { Author } from '../../author/index.ts';
import { contentLikeRepo, postRepo, type Visibility } from '../../post/index.ts';
import { tagRepo, type Tag } from '../../tag/index.ts';
import { userRepo } from '../../user/index.ts';
import { followedAuthorRepo } from '../followed-author.repo.ts';
import { interestRepo } from '../interest.repo.ts';
import type { UserSearch } from '../profile.schemas.ts';
import { userFollowRepo } from '../user-follow.repo.ts';
import { userSearchRepo } from '../user-search.repo.ts';

type ProfileSections = { interests?: Tag[]; followedAuthors?: Author[] };

let viewerId: number;
let react: Tag;
let testing: Tag;
let martin: Author;

beforeEach(async () => {
  viewerId = await createUserWithProfile('ivan');
  [react, testing] = (await tagRepo.findOrCreateByNames(['React', 'Testing']))._unsafeUnwrap() as [
    Tag,
    Tag,
  ];
  [martin] = (await insertAuthors(['Robert C. Martin'])) as [Author];
});

async function createUserWithProfile(
  name: string,
  { interests = [], followedAuthors = [] }: ProfileSections = {}
): Promise<number> {
  const userId = (await userRepo.create(makeNewUser(name)))._unsafeUnwrap().id;
  await interestRepo.replaceForUser(userId, interests.map((tag) => tag.id));
  await followedAuthorRepo.replaceForUser(userId, followedAuthors.map((author) => author.id));
  return userId;
}

async function publishPost(
  authorId: number,
  visibility: Visibility = 'public',
  repostOfId: number | null = null
): Promise<number> {
  const fields = {
    visibility,
    title: 'Finished Clean Code',
    summary: null,
    body: 'The chapter on names changed how I review code.',
    coverImageId: null,
    bookId: null,
    tagIds: [],
  };
  return (await postRepo.create(authorId, fields, repostOfId))._unsafeUnwrap();
}

async function searchNames(search: Partial<UserSearch>, limit = 20, offset = 0) {
  const fullSearch: UserSearch = {
    query: undefined,
    tagIds: [],
    authorKeys: [],
    match: 'exact',
    ...search,
  };
  const found = (await userSearchRepo.search(viewerId, fullSearch, limit, offset))._unsafeUnwrap();
  return found.map((item) => item.user.name);
}

describe('search', () => {
  describe('by name', () => {
    test('finds a user by part of their name, in any case', async () => {
      await createUserWithProfile('Maria Ivanova');
      await createUserWithProfile('Petar');

      expect(await searchNames({ query: 'ivanov' })).toEqual(['Maria Ivanova']);
    });

    test('finds "Dimitar" from the misspelled "dimitur"', async () => {
      await createUserWithProfile('Dimitar');
      await createUserWithProfile('Petar');

      expect(await searchNames({ query: 'dimitur' })).toEqual(['Dimitar']);
    });

    test('leaves out the signed-in user, also when their name matches', async () => {
      await createUserWithProfile('ivana');

      expect(await searchNames({ query: 'ivan' })).toEqual(['ivana']);
    });

    test('orders the exact name first, then the names starting with the query, then the rest', async () => {
      await createUserWithProfile('hristiana');
      await createUserWithProfile('anastasia');
      await createUserWithProfile('Ana');

      expect(await searchNames({ query: 'ana' })).toEqual(['Ana', 'anastasia', 'hristiana']);
    });
  });

  describe('with match=exact', () => {
    test('keeps the users with every interest and author searched for', async () => {
      await createUserWithProfile('maria', {
        interests: [testing, react],
        followedAuthors: [martin],
      });
      await createUserWithProfile('petar', { interests: [react], followedAuthors: [martin] });
      await createUserWithProfile('georgi', { interests: [react, testing] });

      const found = await searchNames({
        tagIds: [react.id, testing.id],
        authorKeys: [martin.openLibraryKey],
      });

      expect(found).toEqual(['maria']);
    });

    test('keeps every user other than the viewer without interests and authors, those with the most followers first', async () => {
      const petarId = await createUserWithProfile('petar');
      await createUserWithProfile('maria');
      await createUserWithProfile('georgi');
      await userFollowRepo.follow(viewerId, petarId);

      expect(await searchNames({})).toEqual(['petar', 'georgi', 'maria']);
    });

    test('keeps no user for an author key that no author has', async () => {
      await createUserWithProfile('maria', { followedAuthors: [martin] });

      expect(await searchNames({ authorKeys: ['OL999999A'] })).toEqual([]);
    });
  });

  describe('with match=partial', () => {
    test('keeps the users with some but not all of the interests and authors, those with the most first', async () => {
      await createUserWithProfile('maria', {
        interests: [react, testing],
        followedAuthors: [martin],
      });
      await createUserWithProfile('petar', { interests: [react] });
      await createUserWithProfile('georgi', { interests: [testing], followedAuthors: [martin] });
      await createUserWithProfile('elena');

      const found = await searchNames({
        tagIds: [react.id, testing.id],
        authorKeys: [martin.openLibraryKey],
        match: 'partial',
      });

      expect(found).toEqual(['georgi', 'petar']);
    });

    test('keeps no user without interests and authors', async () => {
      await createUserWithProfile('maria', { interests: [react] });

      expect(await searchNames({ match: 'partial' })).toEqual([]);
    });
  });

  test('returns the users that offset and limit choose', async () => {
    for (const name of ['ana', 'boris', 'cveta', 'dimo']) await createUserWithProfile(name);

    expect(await searchNames({}, 2, 1)).toEqual(['boris', 'cveta']);
  });

  test("returns each user's bio, interests and authors in their order, and their followers", async () => {
    const mariaId = await createUserWithProfile('maria', {
      interests: [testing, react],
      followedAuthors: [martin],
    });
    const petarId = await createUserWithProfile('petar');
    await userFollowRepo.follow(viewerId, mariaId);
    await userFollowRepo.follow(petarId, mariaId);

    const found = await userSearchRepo.search(
      viewerId,
      { query: 'maria', tagIds: [], authorKeys: [], match: 'exact' },
      20,
      0
    );

    expect(found._unsafeUnwrap()).toEqual([
      {
        user: { id: mariaId, name: 'maria' },
        bio: '',
        avatar: null,
        interests: [testing, react],
        followedAuthors: [martin],
        followerCount: 2,
        postCount: 0,
        likeCount: 0,
      },
    ]);
  });

  test("counts the user's public posts and their likes, without their private posts and reposts", async () => {
    const mariaId = await createUserWithProfile('maria');
    const petarId = await createUserWithProfile('petar');
    const publicPostId = await publishPost(mariaId);
    const privatePostId = await publishPost(mariaId, 'private');
    const petarsPostId = await publishPost(petarId);
    const repostId = await publishPost(mariaId, 'public', petarsPostId);
    await contentLikeRepo.like(viewerId, publicPostId);
    await contentLikeRepo.like(petarId, publicPostId);
    await contentLikeRepo.like(mariaId, privatePostId);
    await contentLikeRepo.like(viewerId, repostId);

    const found = await userSearchRepo.search(
      viewerId,
      { query: 'maria', tagIds: [], authorKeys: [], match: 'exact' },
      20,
      0
    );

    expect(found._unsafeUnwrap()).toMatchObject([{ postCount: 1, likeCount: 2 }]);
  });
});
