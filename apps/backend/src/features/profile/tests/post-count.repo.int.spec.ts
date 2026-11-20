import { beforeEach, describe, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { contentLikeRepo, postRepo, type Visibility } from '../../post/index.ts';
import { userRepo } from '../../user/index.ts';
import { postCountRepo } from '../post-count.repo.ts';

let ivanId: number;
let mariaId: number;

beforeEach(async () => {
  ivanId = await createUser('ivan');
  mariaId = await createUser('maria');
});

async function createUser(name: string): Promise<number> {
  return (await userRepo.create(makeNewUser(name)))._unsafeUnwrap().id;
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

describe('findByUser', () => {
  test('returns zero posts and likes for a new user', async () => {
    const result = await postCountRepo.findByUser(mariaId);

    expect(result._unsafeUnwrap()).toEqual({ postCount: 0, likeCount: 0 });
  });

  test("counts the user's public posts and their likes, without their private posts and reposts", async () => {
    const petarId = await createUser('petar');
    const publicPostId = await publishPost(mariaId);
    const privatePostId = await publishPost(mariaId, 'private');
    const petarsPostId = await publishPost(petarId);
    const repostId = await publishPost(mariaId, 'public', petarsPostId);
    await contentLikeRepo.like(ivanId, publicPostId);
    await contentLikeRepo.like(petarId, publicPostId);
    await contentLikeRepo.like(mariaId, privatePostId);
    await contentLikeRepo.like(ivanId, repostId);
    await contentLikeRepo.like(ivanId, petarsPostId);

    const result = await postCountRepo.findByUser(mariaId);

    expect(result._unsafeUnwrap()).toEqual({ postCount: 1, likeCount: 2 });
  });

  test('returns undefined for a user that does not exist', async () => {
    const result = await postCountRepo.findByUser(mariaId + 1);

    expect(result._unsafeUnwrap()).toBeUndefined();
  });
});
