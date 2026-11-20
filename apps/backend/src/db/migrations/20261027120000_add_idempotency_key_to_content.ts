import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('content', function (table) {
    // The client's key for the request that published the content. Null for the content published
    // before the key, and for the seeds' content.
    table.uuid('idempotencyKey');
    table.unique(['authorId', 'idempotencyKey'], {
      indexName: 'content_author_idempotency_key_key',
    });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('content', function (table) {
    table.dropUnique(['authorId', 'idempotencyKey'], 'content_author_idempotency_key_key');
    table.dropColumn('idempotencyKey');
  });
}
