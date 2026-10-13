import bodyParser from '@koa/bodyparser';
import cors from '@koa/cors';
import Koa from 'koa';
import { CONFIG } from './config.js';
import { createAuthRouter } from './features/auth/auth.controller.js';
import { createAuthService, type AuthService } from './features/auth/auth.service.js';
import { refreshTokenRepo } from './features/auth/refresh-token.repo.js';
import { createUserService, userRepo } from './features/user/index.js';
import { logger } from './lib/logger.ts';
import { globalExceptionHandler } from './lib/middleware/global-exception.js';

export type Deps = {
  authService: AuthService;
};

const defaultDeps: Deps = {
  authService: createAuthService(createUserService(userRepo), refreshTokenRepo, CONFIG.JWT_SECRET),
};

export function createApp(dependencies: Deps = defaultDeps): Koa {
  const app = new Koa();

  app.use(cors({ origin: CONFIG.CORS_ORIGIN, credentials: true }));
  app.use(globalExceptionHandler);
  app.use(async (ctx, next) => {
    logger.info('[http] request', { method: ctx.method, path: ctx.path });
    await next();
  });
  app.use(bodyParser());

  app.use(createAuthRouter(dependencies.authService).routes());

  return app;
}
