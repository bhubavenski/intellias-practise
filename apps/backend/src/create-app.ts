import bodyParser from '@koa/bodyparser';
import cors from '@koa/cors';
import Koa from 'koa';
import { CONFIG } from './config.js';
import { createAuthRouter } from './features/auth/auth.controller.js';
import {
  createAuthService,
  type AuthService,
} from './features/auth/auth.service.js';
import { refreshTokenRepo } from './features/auth/refresh-token.repo.js';
import { createAuthorRouter } from './features/author/author.controller.ts';
import {
  authorRepo,
  createAuthorService,
  type AuthorService,
} from './features/author/index.ts';
import { createBookRouter } from './features/book/book.controller.ts';
import {
  bookRepo,
  bookReviewRepo,
  createBookService,
  type BookService,
} from './features/book/index.ts';
import { createCommentRouter } from './features/comment/comment.controller.ts';
import {
  commentLikeRepo,
  commentRepo,
  createCommentService,
  type CommentService,
} from './features/comment/index.ts';
import { createImageRouter } from './features/image/image.controller.ts';
import {
  createImageService,
  imageRepo,
  type ImageService,
} from './features/image/index.ts';
import { createPostRouter } from './features/post/post.controller.ts';
import {
  contentLikeRepo,
  createPostService,
  postRepo,
  type PostService,
} from './features/post/index.ts';
import { bioRepo } from './features/profile/bio.repo.ts';
import { followedAuthorRepo } from './features/profile/followed-author.repo.ts';
import { interestRepo } from './features/profile/interest.repo.ts';
import { postCountRepo } from './features/profile/post-count.repo.ts';
import { profileImageRepo } from './features/profile/profile-image.repo.ts';
import { createProfileRouter } from './features/profile/profile.controller.ts';
import {
  createProfileService,
  type ProfileService,
} from './features/profile/profile.service.ts';
import { socialLinkRepo } from './features/profile/social-link.repo.ts';
import { userFollowRepo } from './features/profile/user-follow.repo.ts';
import { userSearchRepo } from './features/profile/user-search.repo.ts';
import {
  createTagService,
  tagRepo,
  type TagService,
} from './features/tag/index.ts';
import { createTagRouter } from './features/tag/tag.controller.ts';
import {
  createUserService,
  userRepo,
  type UserService,
} from './features/user/index.ts';
import { createUserRouter } from './features/user/user.controller.ts';
import { globalExceptionHandler } from './lib/middleware/global-exception.js';
import { globalLogger } from './lib/middleware/global-logger.ts';
import type { RateLimit } from './lib/middleware/rate-limit.ts';
import { objectStorage } from './storage.ts';

export type Deps = {
  authService: AuthService;
  userService: UserService;
  profileService: ProfileService;
  tagService: TagService;
  authorService: AuthorService;
  imageService: ImageService;
  postService: PostService;
  bookService: BookService;
  commentService: CommentService;
};

const userService = createUserService(userRepo);
const tagService = createTagService(tagRepo);
const imageService = createImageService({ imageRepo, objectStorage });
const bookService = createBookService({ bookRepo, bookReviewRepo });
const postService = createPostService({
  postRepo,
  userService,
  tagService,
  imageService,
  bookService,
  contentLikeRepo,
});

const defaultDeps: Deps = {
  authService: createAuthService(
    userService,
    refreshTokenRepo,
    CONFIG.JWT_SECRET
  ),
  userService,
  profileService: createProfileService({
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
  }),
  tagService,
  authorService: createAuthorService(authorRepo),
  imageService,
  postService,
  bookService,
  commentService: createCommentService({ commentRepo, commentLikeRepo, postService }),
};

const defaultAuthRateLimit: RateLimit = {
  max: CONFIG.AUTH_RATE_LIMIT_MAX,
  windowMs: CONFIG.AUTH_RATE_LIMIT_WINDOW_MS,
};

const allowedOrigins = [CONFIG.CORS_ORIGIN];
if (CONFIG.DOCS_ORIGIN) {
  allowedOrigins.push(CONFIG.DOCS_ORIGIN);
}

export function createApp(
  overrides: Partial<Deps> = {},
  authRateLimit: RateLimit = defaultAuthRateLimit
): Koa {
  const dependencies: Deps = { ...defaultDeps, ...overrides };
  const app = new Koa();

  app.use(
    cors({
      origin: allowKnownOrigin,
      credentials: true,
      exposeHeaders: ['Retry-After', 'Idempotent-Replayed'],
    })
  );

  app.use(globalLogger);

  app.use(globalExceptionHandler);
  // The parser skips the body of a method that isn't in the list, and DELETE isn't by default.
  app.use(bodyParser({ parsedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'] }));

  app.use(createAuthRouter(dependencies.authService, authRateLimit).routes());

  app.use(
    createUserRouter(dependencies.userService, CONFIG.JWT_SECRET).routes()
  );

  app.use(
    createProfileRouter(dependencies.profileService, CONFIG.JWT_SECRET).routes()
  );

  app.use(createTagRouter(dependencies.tagService).routes());

  app.use(
    createAuthorRouter(dependencies.authorService, CONFIG.JWT_SECRET).routes()
  );

  app.use(
    createImageRouter(dependencies.imageService, CONFIG.JWT_SECRET).routes()
  );

  app.use(createPostRouter(dependencies.postService, CONFIG.JWT_SECRET).routes());

  app.use(createBookRouter(dependencies.bookService, CONFIG.JWT_SECRET).routes());

  app.use(createCommentRouter(dependencies.commentService, CONFIG.JWT_SECRET).routes());

  return app;
}

/** An origin the API doesn't know gets no CORS headers, so the browser blocks its requests. */
function allowKnownOrigin(ctx: Koa.Context): string {
  const requestOrigin = ctx.get('Origin');
  return allowedOrigins.includes(requestOrigin) ? requestOrigin : '';
}
