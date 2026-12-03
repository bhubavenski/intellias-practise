import { loadConfig } from '../src/load-config.ts';
import { createTestKnex } from './knex.ts';

export default async function setup(): Promise<void> {
  const knex = createTestKnex(loadConfig(process.env));
  try {
    await knex.migrate.latest();
  } finally {
    await knex.destroy();
  }
}
