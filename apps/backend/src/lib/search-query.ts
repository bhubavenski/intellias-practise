import { z } from 'zod';

/**
 * A catalog's search: the query trimmed, lowercased and with its runs of whitespace collapsed, and
 * how many results to return.
 */
export const searchQuerySchema = z.object({
  query: z.string().transform(normalizeSearchText).pipe(z.string().min(2).max(100)),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

function normalizeSearchText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}
