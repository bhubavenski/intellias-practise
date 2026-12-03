import Router from '@koa/router';
import type { ServiceError } from '@library-community/service-lib';
import type { Context } from 'koa';
import type { HealthService } from './health.service.ts';

function sendHealthError(ctx: Context, error: HealthError) {
  switch (error.type) {
    case 'DATABASE_UNREACHABLE':
      ctx.status = 503;
      ctx.body = { code: 'DATABASE_UNREACHABLE', message: 'The database does not answer' };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled health error', { cause: unhandled });
    }
  }
}

export function createHealthRouter(healthService: HealthService): Router {
  const router = new Router();

  router.get('/health', async (ctx) => {
    const databaseCheck = await healthService.checkDatabase();

    databaseCheck.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendHealthError(ctx, error)
    );
  });

  return router;
}

type HealthError = ServiceError<HealthService>;
