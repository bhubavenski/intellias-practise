import bodyParser from '@koa/bodyparser';
import {
  createCors,
  createGlobalLogger,
  globalExceptionHandler,
  type RateLimit,
} from '@library-community/service-lib';
import Koa from 'koa';
import { CONFIG } from './config.ts';
import { db } from './db/db.ts';
import { createAuthRouter } from './features/auth/auth.controller.ts';
import {
  createAuthService,
  type AuthService,
} from './features/auth/auth.service.ts';
import { createRefreshTokenRepo } from './features/auth/refresh-token.repo.ts';
import { createAuthorRouter } from './features/author/author.controller.ts';
import { createInternalAuthorRouter } from './features/author/internal-author.controller.ts';
import {
  createAuthorRepo,
  createAuthorService,
  type AuthorService,
} from './features/author/index.ts';
import { createBookRouter } from './features/book/book.controller.ts';
import { createInternalBookRouter } from './features/book/internal-book.controller.ts';
import {
  createBookRepo,
  createBookReviewRepo,
  createBookService,
  type BookService,
} from './features/book/index.ts';
import { createCommentRouter } from './features/comment/comment.controller.ts';
import {
  createCommentLikeRepo,
  createCommentRepo,
  createCommentService,
  type CommentService,
} from './features/comment/index.ts';
import { createHealthRouter } from './features/health/health.controller.ts';
import {
  createHealthRepo,
  createHealthService,
  type HealthService,
} from './features/health/index.ts';
import { createImageClient } from './features/image-client/index.ts';
import { createImageRepo, createImageService } from './features/image/index.ts';
import { createPostRouter } from './features/post/post.controller.ts';
import {
  createContentLikeRepo,
  createPostRepo,
  createPostService,
  type PostService,
} from './features/post/index.ts';
import { createBioRepo } from './features/profile/bio.repo.ts';
import { createFollowedAuthorRepo } from './features/profile/followed-author.repo.ts';
import { createInternalUserRouter } from './features/profile/internal-user.controller.ts';
import { createInterestRepo } from './features/profile/interest.repo.ts';
import { createPostCountRepo } from './features/profile/post-count.repo.ts';
import { createProfileImageRepo } from './features/profile/profile-image.repo.ts';
import { createProfileRouter } from './features/profile/profile.controller.ts';
import {
  createProfileService,
  type ProfileService,
} from './features/profile/profile.service.ts';
import { createSocialLinkRepo } from './features/profile/social-link.repo.ts';
import { createUserFollowRepo } from './features/profile/user-follow.repo.ts';
import { createUserSearchRepo } from './features/profile/user-search.repo.ts';
import { createUserWithInterestsRepo } from './features/profile/user-with-interests.repo.ts';
import {
  createTagRepo,
  createTagService,
  type TagService,
} from './features/tag/index.ts';
import { createInternalTagRouter } from './features/tag/internal-tag.controller.ts';
import { createTagRouter } from './features/tag/tag.controller.ts';
import {
  createUserRepo,
  createUserService,
  type UserService,
} from './features/user/index.ts';
import { createUserRouter } from './features/user/user.controller.ts';
import { redis } from './redis.ts';

const userService = createUserService(createUserRepo(db));
const tagService = createTagService(createTagRepo(db));
const imageService = createImageService({
  imageRepo: createImageRepo(db),
  imageClient: createImageClient({
    baseUrl: CONFIG.MEDIA_SERVICE_URL,
    timeoutMs: CONFIG.MEDIA_SERVICE_TIMEOUT_MS,
  }),
});
const bookService = createBookService({
  bookRepo: createBookRepo(db),
  bookReviewRepo: createBookReviewRepo(db),
});
const postService = createPostService({
  postRepo: createPostRepo(db),
  userService,
  tagService,
  imageService,
  bookService,
  contentLikeRepo: createContentLikeRepo(db),
});

const defaultDeps: Deps = {
  authService: createAuthService(userService, createRefreshTokenRepo(db), {
    privateKey: CONFIG.JWT_PRIVATE_KEY,
    publicKey: CONFIG.JWT_PUBLIC_KEY,
  }),
  userService,
  profileService: createProfileService({
    userService,
    tagService,
    imageService,
    profileImageRepo: createProfileImageRepo(db),
    bioRepo: createBioRepo(db),
    socialLinkRepo: createSocialLinkRepo(db),
    interestRepo: createInterestRepo(db),
    followedAuthorRepo: createFollowedAuthorRepo(db),
    userFollowRepo: createUserFollowRepo(db),
    postCountRepo: createPostCountRepo(db),
    userSearchRepo: createUserSearchRepo(db),
    userWithInterestsRepo: createUserWithInterestsRepo(db),
  }),
  tagService,
  authorService: createAuthorService(createAuthorRepo(db)),
  postService,
  bookService,
  commentService: createCommentService({
    commentRepo: createCommentRepo(db),
    commentLikeRepo: createCommentLikeRepo(db),
    postService,
  }),
  healthService: createHealthService(createHealthRepo(db)),
};

const defaultAuthRateLimit: RateLimit = {
  max: CONFIG.AUTH_RATE_LIMIT_MAX,
  windowMs: CONFIG.AUTH_RATE_LIMIT_WINDOW_MS,
  redis,
  keyPrefix: 'rate-limit',
};

export function createApp(
  overrides: Partial<Deps> = {},
  authRateLimit: RateLimit = defaultAuthRateLimit
): Koa {
  const dependencies: Deps = { ...defaultDeps, ...overrides };
  const app = new Koa();
  // The gateway puts the client's address in X-Forwarded-For, in place of any the client sent, so
  // the address is the last one in it
  app.proxy = true;
  app.maxIpsCount = 1;

  app.use(createCors(CONFIG, ['Retry-After', 'Idempotent-Replayed']));

  app.use(createGlobalLogger('backend'));

  app.use(globalExceptionHandler);
  // The parser skips the body of a method that isn't in the list, and DELETE isn't by default.
  app.use(bodyParser({ parsedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'] }));

  app.use(createAuthRouter(dependencies.authService, authRateLimit).routes());

  app.use(
    createUserRouter(dependencies.userService, CONFIG.JWT_PUBLIC_KEY).routes()
  );

  app.use(
    createProfileRouter(dependencies.profileService, CONFIG.JWT_PUBLIC_KEY).routes()
  );
  app.use(createInternalUserRouter(dependencies.profileService).routes());

  app.use(createTagRouter(dependencies.tagService).routes());
  app.use(createInternalTagRouter(dependencies.tagService).routes());

  app.use(
    createAuthorRouter(dependencies.authorService, CONFIG.JWT_PUBLIC_KEY).routes()
  );
  app.use(createInternalAuthorRouter(dependencies.authorService).routes());

  app.use(createPostRouter(dependencies.postService, CONFIG.JWT_PUBLIC_KEY).routes());

  app.use(createBookRouter(dependencies.bookService, CONFIG.JWT_PUBLIC_KEY).routes());
  app.use(createInternalBookRouter(dependencies.bookService).routes());

  app.use(createCommentRouter(dependencies.commentService, CONFIG.JWT_PUBLIC_KEY).routes());

  app.use(createHealthRouter(dependencies.healthService).routes());

  return app;
}

export type Deps = {
  authService: AuthService;
  userService: UserService;
  profileService: ProfileService;
  tagService: TagService;
  authorService: AuthorService;
  postService: PostService;
  bookService: BookService;
  commentService: CommentService;
  healthService: HealthService;
};
