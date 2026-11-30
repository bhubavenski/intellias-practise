/** Writes generated/constraints.generated.ts from the database. Run with `pnpm run db:types`. */

import { logger } from '@library-community/service-lib';
import fs from 'node:fs';
import { Client } from 'pg';
import { CONFIG } from '../../config.ts';
import {
  CONSTRAINT_CATALOG_QUERY,
  renderConstraintCatalog,
  type ConstraintRow,
} from '../constraint-catalog.ts';

const OUT_FILE = new URL('../generated/constraints.generated.ts', import.meta.url);

const client = new Client({
  host: CONFIG.DB_HOST,
  port: CONFIG.DB_PORT,
  database: CONFIG.DB_NAME,
  user: CONFIG.DB_USERNAME,
  password: CONFIG.DB_PASSWORD,
});

await client.connect();
try {
  const { rows } = await client.query<ConstraintRow>(CONSTRAINT_CATALOG_QUERY);
  fs.writeFileSync(OUT_FILE, renderConstraintCatalog(rows));
  logger.info('[db] wrote the constraint catalog', {
    file: 'src/db/generated/constraints.generated.ts',
    constraints: rows.length,
  });
} finally {
  await client.end();
}
