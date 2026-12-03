import type { Constraint } from '@library-community/service-lib';
import { constraints as generated } from './generated/constraints.generated.ts';
import type { DB } from './generated/schema.generated.ts';

/**
 * Keyed by the name of the constraint or the unique index in Postgres, which a driver error reports
 * in `constraint`.
 */
export const constraints = generated satisfies Record<string, Constraint<DB>>;

/** The database and the constraint catalog that type the service's repo layer. */
export type CatalogRepoTypes = { db: DB; catalog: typeof constraints };
