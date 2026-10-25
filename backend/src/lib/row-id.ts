import { z } from 'zod';

/**
 * TODO: exmplain in greated detail what the problem is and how this code helps with solving it
 *  Postgres's integer: an id above it would fail the query instead of finding no row. */
const MAX_ROW_ID = 2 ** 31 - 1;

/** A row's id in a JSON body. */
export const rowIdSchema = z.number().int().positive().max(MAX_ROW_ID);

/**
 * TODO: when you are talking about database rows then explicitly state that you are talking about database schema and if it is vendor specific like in this case, because of MAX_ROW_ID, then state the vendor - Postgres
 *  A row's id in a path or a query string, which arrive as text. */
export const rowIdParamSchema = z.coerce.number().int().positive().max(MAX_ROW_ID);
