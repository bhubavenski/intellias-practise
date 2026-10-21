import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE content DROP CONSTRAINT content_visibility_check');
  await knex.raw(
    `ALTER TABLE content ADD CONSTRAINT content_visibility_check CHECK (visibility IN ('public', 'followers', 'private'))`
  );
}

/** The content for followers becomes private, which shows it to fewer users, not more. */
export async function down(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE content DROP CONSTRAINT content_visibility_check');
  await knex('content').where('visibility', 'followers').update({ visibility: 'private' });
  await knex.raw(
    `ALTER TABLE content ADD CONSTRAINT content_visibility_check CHECK (visibility IN ('public', 'private'))`
  );
}
