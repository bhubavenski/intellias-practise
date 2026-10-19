import { z } from 'zod';

/** Postgres's integer: an id above it would fail the query instead of finding no row. */
const MAX_ROW_ID = 2 ** 31 - 1;

/** A row's id in a JSON body. */
export const rowIdSchema = z.number().int().positive().max(MAX_ROW_ID);

/** A row's id in a path or a query string, which arrive as text. */
export const rowIdParamSchema = z.coerce.number().int().positive().max(MAX_ROW_ID);
