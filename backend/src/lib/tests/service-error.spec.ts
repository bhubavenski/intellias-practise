import type { Result } from 'neverthrow';
import { describe, expectTypeOf, test } from 'vitest';
import type { ServiceError } from '../service-error.ts';

type NotFound = { type: 'NOT_FOUND' };
type Taken = { type: 'TAKEN' };

type BookService = {
  find(id: number): Promise<Result<string, NotFound>>;
  create(title: string): Promise<Result<number, Taken>>;
  remove(id: number): Promise<void>;
};

describe('ServiceError', () => {
  test('is every error that the methods return in a Result', () => {
    expectTypeOf<ServiceError<BookService>>().toEqualTypeOf<NotFound | Taken>();
  });
});
