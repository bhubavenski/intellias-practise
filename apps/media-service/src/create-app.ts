import {
  createCors,
  createGlobalLogger,
  globalExceptionHandler,
} from '@library-community/service-lib';
import Koa from 'koa';
import { CONFIG } from './config.ts';
import { db } from './db/db.ts';
import { createHealthRouter } from './features/health/health.controller.ts';
import {
  createHealthRepo,
  createHealthService,
  type HealthService,
} from './features/health/index.ts';
import { createImageRouter } from './features/image/image.controller.ts';
import { createImageRepo } from './features/image/image.repo.ts';
import { createImageService, type ImageService } from './features/image/image.service.ts';
import { createInternalImageRouter } from './features/image/internal-image.controller.ts';
import { objectStorage } from './storage.ts';

const defaultDeps: Deps = {
  imageService: createImageService({ imageRepo: createImageRepo(db), objectStorage }),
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
  app.use(createGlobalLogger('media-service'));
  app.use(globalExceptionHandler);

  app.use(createImageRouter(dependencies.imageService, CONFIG.JWT_PUBLIC_KEY).routes());
  app.use(createInternalImageRouter(dependencies.imageService).routes());
  app.use(createHealthRouter(dependencies.healthService).routes());

  return app;
}

export type Deps = {
  imageService: ImageService;
  healthService: HealthService;
};
