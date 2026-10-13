import bodyParser from '@koa/bodyparser';
import cors from '@koa/cors';
import Koa from 'koa';
import { CONFIG } from './config.js';
import { createAuthRouter } from './features/auth/auth.controller.js';
import { createAuthService, type AuthService } from './features/auth/auth.service.js';
import { refreshTokenRepo } from './features/auth/refresh-token.repo.js';
import { createUserService, userRepo, type UserService } from './features/user/index.ts';
import { createUserRouter } from './features/user/user.controller.ts';
import { logger } from './lib/logger.ts';
import { globalExceptionHandler } from './lib/middleware/global-exception.js';

export type Deps = {
  authService: AuthService;
  userService: UserService;
};

const userService = createUserService(userRepo);

const defaultDeps: Deps = {
  authService: createAuthService(userService, refreshTokenRepo, CONFIG.JWT_SECRET),
  userService,
};

export function createApp(overrides: Partial<Deps> = {}): Koa {
  const dependencies: Deps = { ...defaultDeps, ...overrides };
  const app = new Koa();

  app.use(cors({ origin: CONFIG.CORS_ORIGIN, credentials: true }));
  app.use(globalExceptionHandler);
  app.use(async (ctx, next) => {
    logger.info('[http] request', { method: ctx.method, path: ctx.path });
    await next();
  });
  // The parser skips the body of a method that isn't in the list, and DELETE isn't by default.
  app.use(bodyParser({ parsedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'] }));

  app.use(createAuthRouter(dependencies.authService).routes());
  app.use(createUserRouter(dependencies.userService, CONFIG.JWT_SECRET).routes());

  return app;
}
