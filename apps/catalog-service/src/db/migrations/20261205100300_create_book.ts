import type { Knex } from 'knex';

const BOOK_AREAS = [
  'languages',
  'frontend',
  'backend',
  'mobile',
  'databases',
  'security',
  'devops',
  'architecture',
  'testing',
  'algorithms',
  'ai',
];

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('book', function (table) {
    table.increments('id', { primaryKey: true });
    table.text('openLibraryKey').notNullable();
    table.text('title').notNullable();
    table.specificType('authorNames', 'text[]').notNullable().defaultTo('{}');
    table.integer('firstPublishYear');
    table.integer('coverId');
    table.text('area').notNullable().checkIn(BOOK_AREAS, 'book_area_check');
    // The title and the authors, lowercased, which the app writes with the row: a generated column
    // can't join an array, since array_to_string isn't immutable.
    table.text('searchText').notNullable();
    table.unique(['openLibraryKey'], { indexName: 'book_open_library_key_key' });
    table.index(['area'], 'book_area_idx');
  });
  await knex.raw(
    'CREATE INDEX book_search_text_trgm_idx ON book USING gin ("searchText" gin_trgm_ops)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('book');
}
