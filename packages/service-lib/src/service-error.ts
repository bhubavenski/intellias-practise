import type { Result } from 'neverthrow';

/**
 * Every error in the Results that a service's methods return. A controller that types its error
 * handler with it gets each error a service starts returning, and its exhaustive switch stops
 * compiling until it handles it.
 */
export type ServiceError<Service> = {
  [Method in keyof Service]: Service[Method] extends (
    ...args: never[]
  ) => Promise<Result<unknown, infer Failure>>
    ? Failure
    : never;
}[keyof Service];
