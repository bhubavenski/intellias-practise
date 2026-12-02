import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('image', function (table) {
    // Made by the service, which stores the file under it before the row exists.
    table.uuid('id').primary({ constraintName: 'image_pkey' });
    // The user who uploaded it. The users are in core-service's database, so no foreign key checks
    // that the user exists.
    table.integer('ownerId').notNullable();
    table.integer('width').notNullable();
    table.integer('height').notNullable();
    table.integer('sizeBytes').notNullable();
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('image');
}
