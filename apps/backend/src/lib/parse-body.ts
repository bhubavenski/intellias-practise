import { err, ok, type Result } from 'neverthrow';
import type { z } from 'zod';

export function parseBody<T extends z.ZodType>(
  body: unknown,
  schema: T
): Result<z.output<T>, InvalidBody> {
  const parsed = schema.safeParse(body);
  return parsed.success
    ? ok(parsed.data)
    : err({ type: 'INVALID_BODY', issues: parsed.error.issues });
}

export type InvalidBody = { type: 'INVALID_BODY'; issues: z.core.$ZodIssue[] };
