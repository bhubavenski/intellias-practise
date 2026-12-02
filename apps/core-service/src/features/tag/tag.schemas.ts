import type { Selectable } from 'kysely';
import { z } from 'zod';
import type { Tag as DbTag } from '../../db/generated/schema.generated.ts';

/** A name as a tag stores and shows it: trimmed, with its runs of whitespace collapsed. */
export function cleanTagName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

const TAG_NAME_LENGTH = 'Write a name of 1 to 50 characters.';

export const tagNameSchema = z
  .string()
  .transform(cleanTagName)
  .pipe(z.string().min(1, TAG_NAME_LENGTH).max(50, TAG_NAME_LENGTH));

/** The names of the tags that another service needs, which are found or created. */
export const tagNamesSchema = z.object({
  names: z.array(tagNameSchema).min(1).max(1000),
});

export type Tag = Pick<Selectable<DbTag>, 'id' | 'name'>;
