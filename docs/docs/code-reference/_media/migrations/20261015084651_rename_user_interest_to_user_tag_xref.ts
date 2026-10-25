import type { Knex } from 'knex';

/**
 * Renaming a table keeps the names of its constraints. Since Postgres 18, NOT NULL constraints
 * have names too.
 */
const CONSTRAINT_RENAMES = [
  ['user_interest_pkey', 'user_tag_xref_pkey'],
  ['user_interest_user_fkey', 'user_tag_xref_user_fkey'],
  ['user_interest_tag_fkey', 'user_tag_xref_tag_fkey'],
  ['user_interest_userId_not_null', 'user_tag_xref_userId_not_null'],
  ['user_interest_tagId_not_null', 'user_tag_xref_tagId_not_null'],
  ['user_interest_position_not_null', 'user_tag_xref_position_not_null'],
] as const;

export async function up(knex: Knex): Promise<void> {
  await knex.schema.renameTable('user_interest', 'user_tag_xref');
  for (const [oldName, newName] of CONSTRAINT_RENAMES) {
    await renameConstraint(knex, oldName, newName);
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const [oldName, newName] of CONSTRAINT_RENAMES) {
    await renameConstraint(knex, newName, oldName);
  }
  await knex.schema.renameTable('user_tag_xref', 'user_interest');
}

async function renameConstraint(knex: Knex, from: string, to: string): Promise<void> {
  await knex.raw('ALTER TABLE user_tag_xref RENAME CONSTRAINT ?? TO ??', [from, to]);
}
