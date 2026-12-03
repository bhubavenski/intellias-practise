import bodyParser from '@koa/bodyparser';
import {
  createCors,
  createGlobalLogger,
  globalExceptionHandler,
} from '@library-community/service-lib';
import Koa from 'koa';
import { CONFIG } from './config.ts';
import { db } from './db/db.ts';
import { createAuthorRouter } from './features/author/author.controller.ts';
import {
  createAuthorRepo,
  createAuthorService,
  type AuthorService,
} from './features/author/index.ts';
import { createCoreServiceClient } from './features/core-service-client/index.ts';
import { createBookRouter } from './features/book/book.controller.ts';
import {
  createBookRepo,
  createBookReviewRepo,
  createBookService,
  type BookService,
} from './features/book/index.ts';
import { createHealthRouter } from './features/health/health.controller.ts';
import {
  createHealthRepo,
  createHealthService,
  type HealthService,
} from './features/health/index.ts';
import { createUserRepo, createUserService } from './features/user/index.ts';

const coreServiceClient = createCoreServiceClient({
  baseUrl: CONFIG.CORE_SERVICE_URL,
  timeoutMs: CONFIG.CORE_SERVICE_TIMEOUT_MS,
});

const defaultDeps: Deps = {
  bookService: createBookService({
    bookRepo: createBookRepo(db),
    bookReviewRepo: createBookReviewRepo(db),
    userService: createUserService({ userRepo: createUserRepo(db), coreServiceClient }),
  }),
  authorService: createAuthorService(createAuthorRepo(db)),
  healthService: createHealthService(createHealthRepo(db)),
};

export function createApp(overrides: Partial<Deps> = {}): Koa {
  const dependencies: Deps = { ...defaultDeps, ...overrides };
  const app = new Koa();
  // The gateway puts the client's address in X-Forwarded-For, in place of any the client sent, so
  // the address is the last one in it
  app.proxy = true;
  app.maxIpsCount = 1;

  app.use(createCors(CONFIG, []));
  app.use(createGlobalLogger('catalog-service'));
  app.use(globalExceptionHandler);
  // The parser skips the body of a method that isn't in the list, and DELETE isn't by default.
  app.use(bodyParser({ parsedMethods: ['POST', 'PUT', 'PATCH', 'DELETE'] }));

  app.use(createBookRouter(dependencies.bookService, CONFIG.JWT_PUBLIC_KEY).routes());
  app.use(createAuthorRouter(dependencies.authorService, CONFIG.JWT_PUBLIC_KEY).routes());
  app.use(createHealthRouter(dependencies.healthService).routes());

  return app;
}

export type Deps = {
  bookService: BookService;
  authorService: AuthorService;
  healthService: HealthService;
};
