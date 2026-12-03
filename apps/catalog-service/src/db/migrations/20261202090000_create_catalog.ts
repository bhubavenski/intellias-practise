import type { Knex } from 'knex';

/**
 * Names that are equal under this, trimmed, lowercased and with runs of whitespace collapsed, are
 * one tag, as in core-service's `tag` table.
 */
const NORMALIZED_NAME = `lower(btrim(regexp_replace(name, '\\s+', ' ', 'g')))`;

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

const SCALES = ['overall', 'difficulty', 'depth', 'relevance', 'applicability', 'timeliness'];

/**
 * The catalog of books and authors, the readers' reviews of the books, and the copies of the
 * core-service's tags and users that the books and the reviews point to. A copy keeps core-service's ids.
 */
export async function up(knex: Knex): Promise<void> {
  // Trusted since Postgres 13, so the database's owner can create it without being a superuser.
  await knex.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');

  // core-service's tags that the books have.
  await knex.schema.createTable('tag', function (table) {
    table.integer('id').primary({ constraintName: 'tag_pkey' });
    table.text('name').notNullable();
    table.specificType('normalizedName', `text GENERATED ALWAYS AS (${NORMALIZED_NAME}) STORED`);
    table.unique(['normalizedName'], { indexName: 'tag_normalized_name_key' });
  });

  // core-service's users who reviewed a book, with their avatar from core-service's copy of images.
  await knex.schema.createTable('user', function (table) {
    table.integer('id').primary({ constraintName: 'user_pkey' });
    table.text('name').notNullable();
    table.uuid('avatarImageId');
    table.integer('avatarWidth');
    table.integer('avatarHeight');
  });
  await knex.raw(
    `ALTER TABLE "user" ADD CONSTRAINT user_avatar_check CHECK (("avatarImageId" IS NULL) = ("avatarWidth" IS NULL) AND ("avatarImageId" IS NULL) = ("avatarHeight" IS NULL))`
  );

  await knex.schema.createTable('author', function (table) {
    table.increments('id', { primaryKey: true });
    table.text('openLibraryKey').notNullable();
    table.text('name').notNullable();
    table.text('topWork');
    table.unique(['openLibraryKey'], { indexName: 'author_open_library_key_key' });
  });
  await knex.raw('CREATE INDEX author_name_trgm_idx ON author USING gin (name gin_trgm_ops)');

  await knex.schema.createTable('book', function (table) {
    table.increments('id', { primaryKey: true });
    table.text('openLibraryKey').notNullable();
    table.text('title').notNullable();
    table.specificType('authorNames', 'text[]').notNullable().defaultTo('{}');
    table.integer('firstPublishYear');
    table.integer('coverId');
    table.text('area').notNullable();
    // The title and the authors, lowercased, which the app writes with the row: a generated column
    // can't join an array, since array_to_string isn't immutable.
    table.text('searchText').notNullable();
    table.unique(['openLibraryKey'], { indexName: 'book_open_library_key_key' });
    table.index(['area'], 'book_area_idx');
  });
  await knex.raw(
    `ALTER TABLE book ADD CONSTRAINT book_area_check CHECK (area IN (${BOOK_AREAS.map((area) => `'${area}'`).join(', ')}))`
  );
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
    // Finds a tag's books; the key starts with the book.
    table.index(['tagId'], 'book_tag_xref_tag_idx');
  });

  await knex.schema.createTable('book_review', function (table) {
    table.increments('id', { primaryKey: true });
    // A user that core-service deletes takes their reviews with them, when the user.deleted event
    // deletes the copy.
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
    table.smallint('overall').notNullable();
    table.smallint('difficulty');
    table.smallint('depth');
    table.smallint('relevance');
    table.smallint('applicability');
    table.smallint('timeliness');
    table.text('text').notNullable().defaultTo('');
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updatedAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    // A user has one review of a book.
    table.unique(['userId', 'bookId'], { indexName: 'book_review_user_book_key' });
    // A page of a book's reviews, the newest first, and the averages of a book's scores.
    table.index(['bookId', 'id'], 'book_review_book_id_idx');
  });
  for (const scale of SCALES) {
    await knex.raw(
      `ALTER TABLE book_review ADD CONSTRAINT book_review_${scale}_check CHECK (${scale} BETWEEN 1 AND 5)`
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('book_review');
  await knex.schema.dropTableIfExists('book_tag_xref');
  await knex.schema.dropTableIfExists('book');
  await knex.schema.dropTableIfExists('author');
  await knex.schema.dropTableIfExists('user');
  await knex.schema.dropTableIfExists('tag');
  await knex.raw('DROP EXTENSION IF EXISTS pg_trgm');
}
