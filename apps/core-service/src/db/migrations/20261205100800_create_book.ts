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

/** core-service's copy of catalog-service's books, with catalog-service's ids. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('book', function (table) {
    table.integer('id').primary({ constraintName: 'book_pkey' });
    table.text('openLibraryKey').notNullable();
    table.text('title').notNullable();
    table.specificType('authorNames', 'text[]').notNullable().defaultTo('{}');
    table.integer('firstPublishYear');
    table.integer('coverId');
    table.text('area').notNullable().checkIn(BOOK_AREAS, 'book_area_check');
    table.unique(['openLibraryKey'], { indexName: 'book_open_library_key_key' });
    table.index(['area'], 'book_area_idx');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('book');
}
