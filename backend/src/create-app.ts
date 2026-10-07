import bodyParser from '@koa/bodyparser';
import cors from '@koa/cors';
import Koa from 'koa';
import { createAuthRouter } from './features/auth/auth.controller.js';
import { createAuthService, type AuthService } from './features/auth/auth.service.js';
import { createUserService, userRepo } from './features/user/index.js';
import { globalExceptionHandler } from './lib/middleware/global-exception.js';

export type Deps = {
  authService: AuthService;
};

/** The real services, used when `createApp` gets none. */
const defaultDeps: Deps = {
  authService: createAuthService(createUserService(userRepo)),
};

/**
 * Use to build the app; tests pass fake services.
 * @param dependencies the services the routes use
 */
export function createApp(dependencies: Deps = defaultDeps): Koa {
  const app = new Koa();

  // register middlewares

  app.use(cors());
  app.use(globalExceptionHandler);
  app.use(async (ctx, next) => {
    console.log('Request Arrived: ', ctx.method, ctx.path);
    await next();
  });
  app.use(bodyParser());

  app.use(createAuthRouter(dependencies.authService).routes());

  // register routes

  return app;
}
