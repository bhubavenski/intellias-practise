import { createRepoLayer, type DbErrorHandlers as RepoErrorHandlers } from '@library-community/service-lib';
import { CONFIG } from '../../config.ts';
import { constraints, type CoreRepoTypes } from '../../db/constraints.ts';
import type { TableName } from '../../db/database.ts';

export const { createRepoHelpers } = createRepoLayer<CoreRepoTypes>(constraints, {
  slowQueryMs: CONFIG.SLOW_QUERY_MS,
});

/** The error handlers of a repo method on one of core-service's tables. */
export type DbErrorHandlers<Table extends TableName> = RepoErrorHandlers<CoreRepoTypes, Table>;
