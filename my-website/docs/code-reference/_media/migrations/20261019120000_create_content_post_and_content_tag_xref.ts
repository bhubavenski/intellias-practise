import type { Knex } from 'knex';

/**
 * Class Table Inheritance: `content` holds what every kind of content has, so that likes,
 * comments and tags point to one table, and each kind adds its own table by the same id. Posts are
 * the first kind; notes and forum topics will be the next.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('content', function (table) {
    table.increments('id', { primaryKey: true });
    table
      .integer('authorId')
      .notNullable()
      .references('id')
      .inTable('user')
      .onDelete('CASCADE')
      .withKeyName('content_author_fkey');
    table.text('kind').notNullable();
    table.text('visibility').notNullable();
    table.timestamp('createdAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updatedAt', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    // A wall: one author's content, the newest first.
    table.index(['authorId', 'id'], 'content_author_id_idx');
  });
  await knex.raw(`ALTER TABLE content ADD CONSTRAINT content_kind_check CHECK (kind IN ('post'))`);
  await knex.raw(
    `ALTER TABLE content ADD CONSTRAINT content_visibility_check CHECK (visibility IN ('public', 'private'))`
  );

  await knex.schema.createTable('post', function (table) {
    table
      .integer('contentId')
      .primary({ constraintName: 'post_pkey' })
      .references('id')
      .inTable('content')
      .onDelete('CASCADE')
      .withKeyName('post_content_fkey');
    table.text('text').notNullable();
    table
      .uuid('coverImageId')
      .references('id')
      .inTable('image')
      .onDelete('RESTRICT')
      .withKeyName('post_cover_image_fkey');
    table.unique(['coverImageId'], { indexName: 'post_cover_image_key' });
  });
  await knex.raw(
    `ALTER TABLE post ADD CONSTRAINT post_text_or_cover_check CHECK (text <> '' OR "coverImageId" IS NOT NULL)`
  );

  await knex.schema.createTable('content_tag_xref', function (table) {
    table
      .integer('contentId')
      .notNullable()
      .references('id')
      .inTable('content')
      .onDelete('CASCADE')
      .withKeyName('content_tag_xref_content_fkey');
    table
      .integer('tagId')
      .notNullable()
      .references('id')
      .inTable('tag')
      .onDelete('RESTRICT')
      .withKeyName('content_tag_xref_tag_fkey');
    table.integer('position').notNullable();
    table.primary(['contentId', 'tagId'], { constraintName: 'content_tag_xref_pkey' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('content_tag_xref');
  await knex.schema.dropTableIfExists('post');
  await knex.schema.dropTableIfExists('content');
}
