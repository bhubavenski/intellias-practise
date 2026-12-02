import type { Knex } from 'knex';

const SCALES = ['overall', 'difficulty', 'depth', 'relevance', 'applicability', 'timeliness'];

/**
 * catalog-service takes the catalog over: it keeps the reviews, the books' tags and the search of
 * the books and the authors, and `catalog-migrate` copies them there before this runs. The `book`
 * and `author` tables become core-service's copies of catalog-service's books and authors, which
 * keep catalog-service's ids, so they lose their own sequences.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.dropTable('book_review');
  await knex.schema.dropTable('book_tag_xref');
  // Drops book_search_text_trgm_idx with it.
  await knex.schema.alterTable('book', function (table) {
    table.dropColumn('searchText');
  });
  await knex.raw('DROP INDEX author_name_trgm_idx');

  for (const table of ['book', 'author']) {
    await knex.raw(`ALTER TABLE ${table} ALTER COLUMN id DROP DEFAULT`);
    await knex.raw(`DROP SEQUENCE ${table}_id_seq`);
  }
}

/** The tables come back empty: the reviews and the books' tags stay in catalog-service. */
export async function down(knex: Knex): Promise<void> {
  for (const table of ['book', 'author']) {
    await knex.raw(`CREATE SEQUENCE ${table}_id_seq OWNED BY ${table}.id`);
    await knex.raw(
      `SELECT setval('${table}_id_seq', coalesce(max(id), 1), max(id) IS NOT NULL) FROM ${table}`
    );
    await knex.raw(`ALTER TABLE ${table} ALTER COLUMN id SET DEFAULT nextval('${table}_id_seq')`);
  }

  await knex.raw('CREATE INDEX author_name_trgm_idx ON author USING gin (name gin_trgm_ops)');
  await knex.schema.alterTable('book', function (table) {
    table.text('searchText');
  });
  await knex.raw(
    `UPDATE book SET "searchText" = lower(btrim(regexp_replace(title || ' ' || array_to_string("authorNames", ' '), '\\s+', ' ', 'g')))`
  );
  await knex.raw('ALTER TABLE book ALTER COLUMN "searchText" SET NOT NULL');
  await knex.raw(
    'CREATE INDEX book_search_text_trgm_idx ON book USING gin ("searchText" gin_trgm_ops)'
  );

  await knex.schema.createTable('book_tag_xref', function (table) {
    table
      .integer('bookId')
      .notNullable()
      .references('id')
      .inTable('book')
      .onDelete('CASCADE')
      .withKeyName('book_tag_xref_book_fkey');
    table
      .integer('tagId')
      .notNullable()
      .references('id')
      .inTable('tag')
      .onDelete('CASCADE')
      .withKeyName('book_tag_xref_tag_fkey');
    table.primary(['bookId', 'tagId'], { constraintName: 'book_tag_xref_pkey' });
    table.index(['tagId'], 'book_tag_xref_tag_idx');
  });

  await knex.schema.createTable('book_review', function (table) {
    table.increments('id', { primaryKey: true });
    table
      .integer('userId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('book_review_user_fkey');
    table
      .integer('bookId')
      .notNullable()
      .references('id')
      .inTable('book')
      .onDelete('CASCADE')
      .withKeyName('book_review_book_fkey');
    for (const scale of SCALES) {
      if (scale === 'overall') table.smallint(scale).notNullable();
      else table.smallint(scale);
    }
    table.text('text').notNullable().defaultTo('');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updatedAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['userId', 'bookId'], { indexName: 'book_review_user_book_key' });
    table.index(['bookId', 'id'], 'book_review_book_id_idx');
  });
  for (const scale of SCALES) {
    await knex.raw(
      `ALTER TABLE book_review ADD CONSTRAINT book_review_${scale}_check CHECK (${scale} BETWEEN 1 AND 5)`
    );
  }
}
