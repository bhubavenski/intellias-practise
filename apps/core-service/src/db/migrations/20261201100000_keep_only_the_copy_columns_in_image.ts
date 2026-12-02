import type { Knex } from 'knex';

/**
 * The table becomes core-service's copy of the images that a post or a user shows: media-service
 * keeps the images themselves, with their size in bytes and when they were uploaded.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image', function (table) {
    table.dropColumn('sizeBytes');
    table.dropColumn('createdAt');
  });
}

/** The sizes and upload times aren't known anymore, so the rows get 0 and the time of the rollback. */
export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('image', function (table) {
    table.integer('sizeBytes').notNullable().defaultTo(0);
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  // The column had no default before.
  await knex.raw('alter table image alter column "sizeBytes" drop default');
}
