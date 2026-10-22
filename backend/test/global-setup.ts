import { loadConfig } from '../src/load-config.js';
import { createTestKnex } from './knex.js';

export default async function setup(): Promise<void> {
  const knex = createTestKnex(loadConfig(process.env));
  try {
    await knex.migrate.latest();
  } finally {
    await knex.destroy();
  }
}
