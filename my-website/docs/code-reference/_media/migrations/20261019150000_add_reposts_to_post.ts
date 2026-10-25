import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('post', function (table) {
    // A repost outlives its original: the id goes null, and isRepost says what the post was.
    table
      .integer('repostOfId')
      .references('id')
      .inTable('content')
      .onDelete('SET NULL')
      .withKeyName('post_repost_of_fkey');
    table.boolean('isRepost').notNullable().defaultTo(false);
    table.index(['repostOfId'], 'post_repost_of_idx');
  });
  await knex.raw(
    `ALTER TABLE post ADD CONSTRAINT post_repost_of_only_repost_check CHECK ("isRepost" OR "repostOfId" IS NULL)`
  );
  await knex.raw('ALTER TABLE post DROP CONSTRAINT post_text_or_cover_check');
  await knex.raw(
    `ALTER TABLE post ADD CONSTRAINT post_text_cover_or_repost_check CHECK (text <> '' OR "coverImageId" IS NOT NULL OR "isRepost")`
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE post DROP CONSTRAINT post_text_cover_or_repost_check');
  await knex.raw('ALTER TABLE post DROP CONSTRAINT post_repost_of_only_repost_check');
  await knex.schema.alterTable('post', function (table) {
    table.dropIndex(['repostOfId'], 'post_repost_of_idx');
    table.dropColumn('isRepost');
    table.dropColumn('repostOfId');
  });
  await knex.raw(
    `ALTER TABLE post ADD CONSTRAINT post_text_or_cover_check CHECK (text <> '' OR "coverImageId" IS NOT NULL)`
  );
}
