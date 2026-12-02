import { rowIdSchema } from '@library-community/service-lib';
import type { Selectable } from 'kysely';
import { z } from 'zod';
import type { Author as DbAuthor } from '../../db/generated/schema.generated.ts';

/** An Open Library author's key, such as OL2653686A. */
export const authorKeySchema = z.string().regex(/^OL\d+A$/, 'Choose an author from the search.');

/** The authors that catalog-service sends for core-service's copy, with the catalog's ids. */
export const copiedAuthorsSchema = z.object({
  authors: z
    .array(
      z.object({
        id: rowIdSchema,
        name: z.string().min(1),
        openLibraryKey: authorKeySchema,
        topWork: z.string().nullable(),
      })
    )
    .min(1)
    .max(1000),
});

export type Author = Selectable<DbAuthor>;
