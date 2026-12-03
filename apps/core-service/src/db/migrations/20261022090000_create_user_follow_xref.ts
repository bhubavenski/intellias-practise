import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('user_follow_xref', function (table) {
    table
      .integer('followerId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_follow_xref_follower_fkey');
    table
      .integer('followedId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('user_follow_xref_followed_fkey');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.primary(['followerId', 'followedId'], { constraintName: 'user_follow_xref_pkey' });
    // Counts a user's followers; the key starts with the follower.
    table.index(['followedId'], 'user_follow_xref_followed_idx');
  });
  await knex.raw(
    `ALTER TABLE user_follow_xref ADD CONSTRAINT user_follow_xref_not_self_check CHECK ("followerId" <> "followedId")`
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('user_follow_xref');
}
