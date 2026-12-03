import { logger } from '@library-community/service-lib';
import { describe, expect, test, vi } from 'vitest';
import { isLoggedConnectionError, redis } from '../redis.ts';

describe('isLoggedConnectionError(error)', () => {
  test('recognizes an error that the connection emitted and logged', () => {
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:6379'), {
      code: 'ECONNREFUSED',
    });

    redis.emit('error', refused);

    expect(logError).toHaveBeenCalledOnce();
    expect(isLoggedConnectionError(refused)).toBe(true);
  });

  test("doesn't recognize an error that the connection didn't emit", () => {
    expect(isLoggedConnectionError(new Error('a queue failed'))).toBe(false);
  });
});
