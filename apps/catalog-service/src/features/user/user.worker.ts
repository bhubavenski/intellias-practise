import { CATALOG_SERVICE_QUEUE, logger, type QueueEvent } from '@library-community/service-lib';
import { Worker, type Job, type WorkerOptions } from 'bullmq';
import type { UserService } from './user.service.ts';

/**
 * Reads catalog-service's queue and keeps the copy of the users as core-service changes them: a new
 * avatar updates a copied user, and a deleted user takes their copy and their reviews with them. A
 * job that throws, e.g. while the database is down, fails, and BullMQ tries it again as many times
 * as core-service's job options say. `options` holds the Redis connection, and the prefix of the
 * queue's keys, which a test sets to a queue of its own.
 */
export function createUserWorker(
  userService: Pick<UserService, 'updateCopy' | 'deleteCopy'>,
  options: Pick<WorkerOptions, 'connection' | 'prefix'>
): Worker {
  const worker = new Worker(CATALOG_SERVICE_QUEUE, handleEvent, options);
  worker.on('completed', (job) => {
    logger.info('[events] handled an event', { jobId: job.id, name: job.name });
  });
  worker.on('failed', (job, error) => {
    logger.warn('[events] an event failed', {
      jobId: job?.id,
      name: job?.name,
      attemptsMade: job?.attemptsMade,
      error,
    });
  });
  worker.on('error', (error) => logger.error('[events] the worker failed', { error }));
  return worker;

  async function handleEvent(job: Job): Promise<void> {
    // core-service names a job after its event's type, and gives it the payload as its data.
    const event = { type: job.name, payload: job.data } as QueueEvent<typeof CATALOG_SERVICE_QUEUE>;
    switch (event.type) {
      case 'user.changed':
        await userService.updateCopy({
          id: event.payload.userId,
          name: event.payload.name,
          avatar: event.payload.avatar,
        });
        return;
      case 'user.deleted':
        await userService.deleteCopy(event.payload.userId);
        return;
      default: {
        const unhandled: never = event;
        throw new Error('Unhandled event', { cause: unhandled });
      }
    }
  }
}
