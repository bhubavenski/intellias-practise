import { createRepoLayer, type DbErrorHandlers as RepoErrorHandlers } from '@library-community/service-lib';
import { CONFIG } from '../../config.ts';
import { constraints, type BackendRepoTypes } from '../../db/constraints.ts';
import type { TableName } from '../../db/database.ts';

/** Features import the repo layer from here, not from its files. */
export { escapeLike } from './escape-like.ts';
export { filterCondition } from './filter-condition.ts';

export const { createRepoHelpers } = createRepoLayer<BackendRepoTypes>(constraints, {
  slowQueryMs: CONFIG.SLOW_QUERY_MS,
});

/** The error handlers of a repo method on one of the backend's tables. */
export type DbErrorHandlers<Table extends TableName> = RepoErrorHandlers<BackendRepoTypes, Table>;
