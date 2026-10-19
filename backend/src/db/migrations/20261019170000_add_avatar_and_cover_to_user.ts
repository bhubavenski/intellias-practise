import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table
      .uuid('avatarImageId')
      .references('id')
      .inTable('image')
      .onDelete('RESTRICT')
      .withKeyName('user_avatar_image_fkey');
    table
      .uuid('coverImageId')
      .references('id')
      .inTable('image')
      .onDelete('RESTRICT')
      .withKeyName('user_cover_image_fkey');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user', function (table) {
    table.dropColumn('coverImageId');
    table.dropColumn('avatarImageId');
  });
}
