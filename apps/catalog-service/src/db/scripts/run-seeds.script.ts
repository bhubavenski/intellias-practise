/**
 * Runs the seed files of a folder, in the order of their names. Run with `pnpm run db:seed` or
 * `pnpm run db:seed:demo`.
 */

import { logger } from '@library-community/service-lib';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { CONFIG } from '../../config.ts';
import type { DB } from '../generated/schema.generated.ts';

const [directory] = process.argv.slice(2);
if (directory === undefined) throw new Error('Pass the folder of the seeds to run');

const db = new Kysely<DB>({
  dialect: new PostgresDialect({
    pool: new Pool({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: CONFIG.DB_NAME,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    }),
  }),
});

try {
  const files = (await fs.readdir(directory)).filter((name) => name.endsWith('.ts')).sort();
  for (const file of files) {
    const { seed } = await import(path.resolve(directory, file));
    await seed(db);
    logger.info(`[seed] ran ${file}`);
  }
} finally {
  await db.destroy();
}
