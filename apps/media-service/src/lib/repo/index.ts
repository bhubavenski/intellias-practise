import { createRepoLayer } from '@library-community/service-lib';
import { CONFIG } from '../../config.ts';
import { constraints, type MediaRepoTypes } from '../../db/constraints.ts';

/** The repos make their helper here, bound to the service's database and constraint catalog. */
export const { createRepoHelpers } = createRepoLayer<MediaRepoTypes>(constraints, {
  slowQueryMs: CONFIG.SLOW_QUERY_MS,
});
