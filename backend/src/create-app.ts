import bodyParser from '@koa/bodyparser';
import cors from '@koa/cors';
import Koa from 'koa';
import { CONFIG } from './config.js';
import { createAuthRouter } from './features/auth/auth.controller.js';
import { createAuthService, type AuthService } from './features/auth/auth.service.js';
import { refreshTokenRepo } from './features/auth/refresh-token.repo.js';
import { createAuthorRouter } from './features/author/author.controller.ts';
import { authorRepo, createAuthorService, type AuthorService } from './features/author/index.ts';
import { followedAuthorRepo } from './features/profile/followed-author.repo.ts';
import { interestRepo } from './features/profile/interest.repo.ts';
import { createProfileRouter } from './features/profile/profile.controller.ts';
import { createProfileService, type ProfileService } from './features/profile/profile.service.ts';
import { socialLinkRepo } from './features/profile/social-link.repo.ts';
import { createTagRouter } from './features/tag/tag.controller.ts';
import { createTagService, tagRepo, type TagService } from './features/tag/index.ts';
import { createUserService, userRepo, type UserService } from './features/user/index.ts';
import { createUserRouter } from './features/user/user.controller.ts';
import { logger } from './lib/logger.ts';
import { globalExceptionHandler } from './lib/middleware/global-exception.js';
import type { RateLimit } from './lib/middleware/rate-limit.ts';

export type Deps = {
  authService: AuthService;
  userService: UserService;
  profileService: ProfileService;
  tagService: TagService;
  authorService: AuthorService;
};

const userService = createUserService(userRepo);
const tagService = createTagService(tagRepo);

const defaultDeps: Deps = {
  authService: createAuthService(userService, refreshTokenRepo, CONFIG.JWT_SECRET),
  userService,
  profileService: createProfileService({
    users: userService,
    tags: tagService,
    socialLinks: socialLinkRepo,
    interests: interestRepo,
    followedAuthors: followedAuthorRepo,
  }),
  tagService,
  authorService: createAuthorService(authorRepo),
};

const defaultAuthRateLimit: RateLimit = {
  max: CONFIG.AUTH_RATE_LIMIT_MAX,
  windowMs: CONFIG.AUTH_RATE_LIMIT_WINDOW_MS,
};

export function createApp(
  overrides: Partial<Deps> = {},
  authRateLimit: RateLimit = defaultAuthRateLimit
): Koa {
  const dependencies: Deps = { ...defaultDeps, ...overrides };
  const app = new Koa();

  app.use(cors({ origin: CONFIG.CORS_ORIGIN, credentials: true, exposeHeaders: ['Retry-After'] }));
  app.use(globalExceptionHandler);
  app.use(async (ctx, next) => {
    logger.info('[http] request', { method: ctx.method, path: ctx.path });
    await next();
  });
  // The parser skips the body of a method that isn't in the list, and DELETE isn't by default.
  app.use(bodyParser({ parsedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'] }));

  app.use(createAuthRouter(dependencies.authService, authRateLimit).routes());
  app.use(createUserRouter(dependencies.userService, CONFIG.JWT_SECRET).routes());
  app.use(createProfileRouter(dependencies.profileService, CONFIG.JWT_SECRET).routes());
  app.use(createTagRouter(dependencies.tagService, CONFIG.JWT_SECRET).routes());
  app.use(createAuthorRouter(dependencies.authorService, CONFIG.JWT_SECRET).routes());

  return app;
}
