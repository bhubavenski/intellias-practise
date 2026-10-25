import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('post', function (table) {
    table.renameColumn('text', 'body');
    table.text('title');
    table.text('summary');
  });
  await knex.raw('ALTER TABLE post DROP CONSTRAINT post_text_cover_or_repost_check');
  await knex.raw(`UPDATE post SET title = 'Untitled' WHERE NOT "isRepost"`);
  await knex.raw(
    `ALTER TABLE post ADD CONSTRAINT post_title_or_repost_check CHECK (title IS NOT NULL OR "isRepost")`
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE post DROP CONSTRAINT post_title_or_repost_check');
  await knex.raw(`UPDATE post SET body = title WHERE body = '' AND "coverImageId" IS NULL`);
  await knex.schema.alterTable('post', function (table) {
    table.dropColumn('summary');
    table.dropColumn('title');
    table.renameColumn('body', 'text');
  });
  await knex.raw(
    `ALTER TABLE post ADD CONSTRAINT post_text_cover_or_repost_check CHECK (text <> '' OR "coverImageId" IS NOT NULL OR "isRepost")`
  );
}
