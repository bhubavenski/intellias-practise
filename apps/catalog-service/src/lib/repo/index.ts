import {
  createRepoLayer,
  type DbErrorHandlers as RepoErrorHandlers,
} from '@library-community/service-lib';
import { CONFIG } from '../../config.ts';
import { constraints, type CatalogRepoTypes } from '../../db/constraints.ts';
import type { TableName } from '../../db/database.ts';

/** The repos make their helper here, bound to the service's database and constraint catalog. */
export const { createRepoHelpers } = createRepoLayer<CatalogRepoTypes>(constraints, {
  slowQueryMs: CONFIG.SLOW_QUERY_MS,
});

/** The error handlers of a repo method on one of the service's tables. */
export type DbErrorHandlers<Table extends TableName> = RepoErrorHandlers<CatalogRepoTypes, Table>;
