import { err, ok, type Result } from 'neverthrow';
import type { z } from 'zod';

export type InvalidQuery = { type: 'INVALID_QUERY'; issues: z.core.$ZodIssue[] };

export function parseQuery<T extends z.ZodType>(
  query: unknown,
  schema: T
): Result<z.output<T>, InvalidQuery> {
  const parsed = schema.safeParse(query);
  return parsed.success
    ? ok(parsed.data)
    : err({ type: 'INVALID_QUERY', issues: parsed.error.issues });
}
