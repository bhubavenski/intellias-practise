import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // pg_trgm comes from the tag table's migration.
  await knex.raw('CREATE INDEX user_name_trgm_idx ON "user" USING gin (name gin_trgm_ops)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX user_name_trgm_idx');
}
