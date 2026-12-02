import type { Knex } from 'knex';

// Normalized as the feeds' query is, so that a phrase matches across a line break.
function normalized(text: string): string {
  return `lower(regexp_replace(${text}, '\\s+', ' ', 'g'))`;
}

export async function up(knex: Knex): Promise<void> {
  const titleAndSummary = `coalesce(title, '') || ' ' || coalesce(summary, '')`;
  await knex.raw(`
    ALTER TABLE post
      ADD COLUMN "searchText" text NOT NULL
        GENERATED ALWAYS AS (${normalized(`${titleAndSummary} || ' ' || body`)}) STORED,
      ADD COLUMN "titleAndSummaryText" text NOT NULL
        GENERATED ALWAYS AS (${normalized(titleAndSummary)}) STORED
  `);
  // pg_trgm comes from the tag table's migration.
  await knex.raw('CREATE INDEX post_search_text_trgm_idx ON post USING gin ("searchText" gin_trgm_ops)');
  await knex.raw(
    'CREATE INDEX post_title_and_summary_text_trgm_idx ON post USING gin ("titleAndSummaryText" gin_trgm_ops)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('post', function (table) {
    table.dropColumn('searchText');
    table.dropColumn('titleAndSummaryText');
  });
}
