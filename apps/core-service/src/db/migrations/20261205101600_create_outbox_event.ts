import type { Knex } from 'knex';

/**
 * The events that core-service sends to the other services. An event is written in the transaction
 * of the change it tells about, so that the two commit together, and the outbox relay puts it in
 * the queue afterwards.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('outbox_event', function (table) {
    table.increments('id', { primaryKey: true });
    table.text('type').notNullable();
    table.jsonb('payload').notNullable();
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    // Null until the relay has put the event in the queue.
    table.timestamp('sentAt', { useTz: true });
    table.index(['id'], 'outbox_event_unsent_idx', { predicate: knex.whereNull('sentAt') });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('outbox_event');
}
