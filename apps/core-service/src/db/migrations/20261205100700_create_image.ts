import type { Knex } from 'knex';

/**
 * core-service's copy of the images that a post or a user shows: media-service keeps the images
 * themselves. An image points to its owner and a user to their avatar and cover, so the user's two
 * foreign keys come here, once both tables exist.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('image', function (table) {
    table.uuid('id').primary({ constraintName: 'image_pkey' });
    table
      .integer('ownerId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('image_owner_fkey');
    table.integer('width').notNullable();
    table.integer('height').notNullable();
  });
  await knex.schema.alterTable('user', function (table) {
    table
      .foreign('avatarImageId', 'user_avatar_image_fkey')
      .references('id')
      .inTable('image')
      .onDelete('RESTRICT');
    table
      .foreign('coverImageId', 'user_cover_image_fkey')
      .references('id')
      .inTable('image')
      .onDelete('RESTRICT');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table.dropForeign('coverImageId', 'user_cover_image_fkey');
    table.dropForeign('avatarImageId', 'user_avatar_image_fkey');
  });
  await knex.schema.dropTableIfExists('image');
}
