import { err, ok, type Result } from 'neverthrow';
import type { z } from 'zod';

export type InvalidHeaders = { type: 'INVALID_HEADERS'; issues: z.core.$ZodIssue[] };

export function parseHeaders<T extends z.ZodType>(
  headers: unknown,
  schema: T
): Result<z.output<T>, InvalidHeaders> {
  const parsed = schema.safeParse(headers);
  return parsed.success
    ? ok(parsed.data)
    : err({ type: 'INVALID_HEADERS', issues: parsed.error.issues });
}
