import type { Knex } from 'knex';

/** The subjects the community reads, offered before any user has added a tag of their own. */
export const TAG_NAMES = [
  'Software engineering',
  'Programming',
  'Computer science',
  'Algorithms',
  'Software architecture',
  'Testing',
  'Data science',
  'Artificial intelligence',
  'Security',
  'Law',
  'Management',
  'Leadership',
  'Product management',
  'Entrepreneurship',
  'Economics',
  'Finance',
  'Mathematics',
  'Statistics',
  'Physics',
  'Psychology',
  'Philosophy',
  'Ethics',
  'History',
  'Productivity',
  'Design',
  'Writing',
  'Biography',
  'Science',
  'Fiction',
  'Classics',
];

export async function seed(knex: Knex): Promise<void> {
  await insertTags(knex, TAG_NAMES);
}

/** Adds the names that aren't a tag yet; a tag that a user already wrote differently is kept. */
export async function insertTags(knex: Knex, names: string[]): Promise<void> {
  await knex('tag')
    .insert(names.map((name) => ({ name })))
    .onConflict('normalizedName')
    .ignore();
}
