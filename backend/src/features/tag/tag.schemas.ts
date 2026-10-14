import { z } from 'zod';

export type Tag = { id: number; name: string };

/** A name as a tag stores and shows it: trimmed, with its runs of whitespace collapsed. */
export function cleanTagName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

/** A name as tags are compared by: cleaned and lowercased, as the table's normalizedName. */
export function normalizeTagName(name: string): string {
  return cleanTagName(name).toLowerCase();
}

const TAG_NAME_LENGTH = 'Write a name of 1 to 50 characters.';

export const tagNameSchema = z
  .string()
  .transform(cleanTagName)
  .pipe(z.string().min(1, TAG_NAME_LENGTH).max(50, TAG_NAME_LENGTH));

export const tagSearchSchema = z.object({
  query: z.string().transform(normalizeTagName).pipe(z.string().min(2).max(100)),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});
