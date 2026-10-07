import { loadEnv } from 'vite';
import { loadConfig } from '../src/load-config.js';
import { createTestKnex } from './knex.js';

/** Brings the test database to the latest migration before the integration tests run. */
export default async function setup(): Promise<void> {
  const knex = createTestKnex(loadConfig(loadEnv('test', './test/', '')));
  try {
    await knex.migrate.latest();
  } finally {
    await knex.destroy();
  }
}
