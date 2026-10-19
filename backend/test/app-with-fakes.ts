import { bookRepo, createBookService } from '../src/features/book/index.ts';
import {
  commentLikeRepo,
  commentRepo,
  createCommentService,
} from '../src/features/comment/index.ts';
import { createImageService, imageRepo } from '../src/features/image/index.ts';
import { contentLikeRepo, createPostService, postRepo } from '../src/features/post/index.ts';
import { followedAuthorRepo } from '../src/features/profile/followed-author.repo.ts';
import { interestRepo } from '../src/features/profile/interest.repo.ts';
import { profileImageRepo } from '../src/features/profile/profile-image.repo.ts';
import { createProfileService } from '../src/features/profile/profile.service.ts';
import { socialLinkRepo } from '../src/features/profile/social-link.repo.ts';
import { createTagService, tagRepo } from '../src/features/tag/index.ts';
import { createUserService, userRepo } from '../src/features/user/index.ts';
import { createApp } from '../src/create-app.ts';
import { createFakeObjectStorage } from './fake-object-storage.ts';
import { createFakeOpenLibrary, type FakeOpenLibrary } from './fake-open-library.ts';

/**
 * The app with its real services and database, but the images' files kept in memory and Open
 * Library faked, so that no test reaches MinIO or the network.
 */
export function createAppWithFakes(openLibrary: FakeOpenLibrary = createFakeOpenLibrary()) {
  const imageService = createImageService({ imageRepo, objectStorage: createFakeObjectStorage() });
  const bookService = createBookService({ bookRepo, openLibrary });
  const userService = createUserService(userRepo);
  const tagService = createTagService(tagRepo);
  const profileService = createProfileService({
    userService,
    tagService,
    imageService,
    profileImageRepo,
    socialLinkRepo,
    interestRepo,
    followedAuthorRepo,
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
