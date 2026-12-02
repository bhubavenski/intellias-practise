import { logger, MEDIA_SERVICE_QUEUE, type QueueEvent } from '@library-community/service-lib';
import { Worker, type Job, type WorkerOptions } from 'bullmq';
import type { ImageService } from './image.service.ts';

/**
 * Reads media-service's queue and deletes the images of each user that core-service deletes. A job
 * that throws, e.g. while MinIO is down, fails, and BullMQ tries it again as many times as the
 * core-service's job options say. `options` holds the Redis connection, and the prefix of the queue's
 * keys, which a test sets to a queue of its own.
 */
export function createImageWorker(
  imageService: Pick<ImageService, 'deleteImagesOf'>,
  options: Pick<WorkerOptions, 'connection' | 'prefix'>
): Worker {
  const worker = new Worker(MEDIA_SERVICE_QUEUE, handleEvent, options);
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
    const event = { type: job.name, payload: job.data } as QueueEvent<typeof MEDIA_SERVICE_QUEUE>;
    switch (event.type) {
      case 'user.deleted':
        await imageService.deleteImagesOf(event.payload.userId);
        return;
      default: {
        const unhandled: never = event.type;
        throw new Error('Unhandled event', { cause: unhandled });
      }
    }
  }
}
