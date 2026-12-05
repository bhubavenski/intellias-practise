/**
 * Creates the service's database, DB_NAME, when the server doesn't have it. Run with
 * `pnpm run db:create`.
 */

import { createDatabaseIfMissing } from '@library-community/service-lib';
import { CONFIG } from '../../config.ts';

await createDatabaseIfMissing({
  host: CONFIG.DB_HOST,
  port: CONFIG.DB_PORT,
  database: CONFIG.DB_NAME,
  user: CONFIG.DB_USERNAME,
  password: CONFIG.DB_PASSWORD,
});
