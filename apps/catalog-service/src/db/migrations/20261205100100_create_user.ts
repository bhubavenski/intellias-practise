import type { Knex } from 'knex';

/**
 * A copy of core-service's users who reviewed a book, with core-service's ids and the avatar from
 * core-service's copy of images.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('user', function (table) {
    table.integer('id').primary({ constraintName: 'user_pkey' });
    table.text('name').notNullable();
    table.uuid('avatarImageId');
    table.integer('avatarWidth');
    table.integer('avatarHeight');
    // An avatar has all three or none.
    table.check(
      `("avatarImageId" IS NULL) = ("avatarWidth" IS NULL)
        AND ("avatarImageId" IS NULL) = ("avatarHeight" IS NULL)`,
      {},
      'user_avatar_check'
    );
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user');
}
