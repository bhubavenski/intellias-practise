import bodyParser from '@koa/bodyparser';
import cors from '@koa/cors';
import Koa from 'koa';
import { globalExceptionHandler } from './lib/middleware/global-exception.js';

/** Use to build the app. */
export function createApp(): Koa {
  const app = new Koa();

  // register middlewares

  app.use(cors());
  app.use(globalExceptionHandler);
  app.use(async (ctx, next) => {
    console.log('Request Arrived: ', ctx.method, ctx.path);
    await next();
  });
  app.use(bodyParser());

  // register routes

  return app;
}
