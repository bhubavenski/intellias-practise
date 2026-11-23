import type { Selectable } from 'kysely';
import { z } from 'zod';
import type { Author as DbAuthor } from '../../db/generated/schema.generated.ts';

/** An Open Library author's key, such as OL2653686A. */
export const authorKeySchema = z.string().regex(/^OL\d+A$/, 'Choose an author from the search.');

export type Author = Selectable<DbAuthor>;
