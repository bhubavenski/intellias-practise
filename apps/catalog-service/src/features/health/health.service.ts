import type { Result } from 'neverthrow';
import type { DatabaseUnreachable } from './health.errors.ts';
import type { createHealthRepo } from './health.repo.ts';

export function createHealthService(healthRepo: HealthRepo) {
  return {
    /** Forwards to healthRepo.pingDatabase. */
    async checkDatabase(): Promise<Result<void, DatabaseUnreachable>> {
      return healthRepo.pingDatabase();
    },
  };
}

export type HealthService = ReturnType<typeof createHealthService>;

export type HealthRepo = ReturnType<typeof createHealthRepo>;
