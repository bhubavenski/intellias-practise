import { createBookService } from '../src/features/book/index.ts';
import { createCommentService } from '../src/features/comment/index.ts';
import type { ImageClient } from '../src/features/image-client/index.ts';
import { createImageService } from '../src/features/image/index.ts';
import { createPostService } from '../src/features/post/index.ts';
import { createProfileService } from '../src/features/profile/profile.service.ts';
import { createTagService } from '../src/features/tag/index.ts';
import { createUserService } from '../src/features/user/index.ts';
import { createApp } from '../src/create-app.ts';
import { createFakeImageClient } from './fake-image-client.ts';
import {
  bioRepo,
  bookRepo,
  bookReviewRepo,
  commentLikeRepo,
  commentRepo,
  contentLikeRepo,
  followedAuthorRepo,
  imageRepo,
  interestRepo,
  postCountRepo,
  postRepo,
  profileImageRepo,
  socialLinkRepo,
  tagRepo,
  userFollowRepo,
  userRepo,
  userSearchRepo,
  userWithInterestsRepo,
} from './repos.ts';

/**
 * TODO: `createAppWithFakes` is misleading name, because the only fake thing about this `app` is the `imageClient`, nothing else, but the name implies that all of the app components are faked. Better one could be `createAppWithFakeImageClient`
 * The app with its real services and database, but media-service's images kept in memory by
 * `imageClient`, so that no test needs media-service.
 */
export function createAppWithFakes(imageClient: ImageClient = createFakeImageClient()) {
  const imageService = createImageService({ imageRepo, imageClient });
  const bookService = createBookService({ bookRepo, bookReviewRepo });
  const userService = createUserService(userRepo);
  const tagService = createTagService(tagRepo);
  const profileService = createProfileService({
    userService,
    tagService,
    imageService,
    profileImageRepo,
    bioRepo,
    socialLinkRepo,
    interestRepo,
    followedAuthorRepo,
    userFollowRepo,
    postCountRepo,
    userSearchRepo,
    userWithInterestsRepo,
  });
  const postService = createPostService({
    postRepo,
    userService,
    tagService,
    imageService,
    bookService,
    contentLikeRepo,
  });
  const commentService = createCommentService({ commentRepo, commentLikeRepo, postService });

  return createApp({
    profileService,
    bookService,
    postService,
    commentService,
  }).callback();
}
