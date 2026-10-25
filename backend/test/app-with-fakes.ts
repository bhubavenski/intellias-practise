import { bookRepo, bookReviewRepo, createBookService } from '../src/features/book/index.ts';
import {
  commentLikeRepo,
  commentRepo,
  createCommentService,
} from '../src/features/comment/index.ts';
import { createImageService, imageRepo } from '../src/features/image/index.ts';
import { contentLikeRepo, createPostService, postRepo } from '../src/features/post/index.ts';
import { bioRepo } from '../src/features/profile/bio.repo.ts';
import { followedAuthorRepo } from '../src/features/profile/followed-author.repo.ts';
import { interestRepo } from '../src/features/profile/interest.repo.ts';
import { postCountRepo } from '../src/features/profile/post-count.repo.ts';
import { profileImageRepo } from '../src/features/profile/profile-image.repo.ts';
import { createProfileService } from '../src/features/profile/profile.service.ts';
import { socialLinkRepo } from '../src/features/profile/social-link.repo.ts';
import { userFollowRepo } from '../src/features/profile/user-follow.repo.ts';
import { userSearchRepo } from '../src/features/profile/user-search.repo.ts';
import { createTagService, tagRepo } from '../src/features/tag/index.ts';
import { createUserService, userRepo } from '../src/features/user/index.ts';
import { createApp } from '../src/create-app.ts';
import { createFakeObjectStorage } from './fake-object-storage.ts';

/**
 * TODO: `createAppWithFakes` is misleading name, because the only fake thing about this `app` is the `objectStorage`, nothing else, but the name implies that all of the app components are faked. Better one could be `createAppWithFakeObjStorage`
 * The app with its real services and database, but the images' files kept in memory, so that no
 * test reaches MinIO.
 */
export function createAppWithFakes() {
  const imageService = createImageService({ imageRepo, objectStorage: createFakeObjectStorage() });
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
    imageService,
    profileService,
    bookService,
    postService,
    commentService,
  }).callback();
}
