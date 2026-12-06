import type { Knex } from 'knex';

// Normalized as the feeds' query is, so that a phrase matches across a line break.
function normalized(text: string): string {
  return `lower(regexp_replace(${text}, '\\s+', ' ', 'g'))`;
}

const TITLE_AND_SUMMARY = `coalesce(title, '') || ' ' || coalesce(summary, '')`;

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('post', function (table) {
    table
      .integer('contentId')
      .primary({ constraintName: 'post_pkey' })
      .references('id')
      .inTable('content')
      .onDelete('CASCADE')
      .withKeyName('post_content_fkey');
    table.text('body').notNullable();
    table
      .uuid('coverImageId')
      .references('id')
      .inTable('image')
      .onDelete('RESTRICT')
      .withKeyName('post_cover_image_fkey');
    // A repost outlives its original: the id goes null, and isRepost says what the post was.
    table
      .integer('repostOfId')
      .references('id')
      .inTable('content')
      .onDelete('SET NULL')
      .withKeyName('post_repost_of_fkey');
    table.boolean('isRepost').notNullable().defaultTo(false);
    table.text('title');
    table.text('summary');
    table
      .specificType(
        'searchText',
        `text GENERATED ALWAYS AS (${normalized(`${TITLE_AND_SUMMARY} || ' ' || body`)}) STORED`
      )
      .notNullable();
    table
      .specificType(
        'titleAndSummaryText',
        `text GENERATED ALWAYS AS (${normalized(TITLE_AND_SUMMARY)}) STORED`
      )
      .notNullable();
    table.unique(['coverImageId'], { indexName: 'post_cover_image_key' });
    table.index(['repostOfId'], 'post_repost_of_idx');
    table.check('"isRepost" OR "repostOfId" IS NULL', {}, 'post_repost_of_only_repost_check');
    table.check('title IS NOT NULL OR "isRepost"', {}, 'post_title_or_repost_check');
  });
  await knex.raw(
    'CREATE INDEX post_search_text_trgm_idx ON post USING gin ("searchText" gin_trgm_ops)'
  );
  await knex.raw(
    `CREATE INDEX post_title_and_summary_text_trgm_idx ON post
       USING gin ("titleAndSummaryText" gin_trgm_ops)`
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('post');
}
