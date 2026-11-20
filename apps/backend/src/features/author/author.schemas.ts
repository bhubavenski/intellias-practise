import type { Selectable } from 'kysely';
import { z } from 'zod';
import type { Author as DbAuthor } from '../../db/generated/schema.generated.ts';

export type Author = Selectable<DbAuthor>;

/** An Open Library author's key, such as OL2653686A. */
export const authorKeySchema = z.string().regex(/^OL\d+A$/, 'Choose an author from the search.');
