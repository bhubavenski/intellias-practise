import type { Kysely } from 'kysely';
import type { DB } from '../generated/schema.generated.ts';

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

export async function seed(db: Kysely<DB>): Promise<void> {
  await insertTags(db, TAG_NAMES);
}

/** Adds the names that aren't a tag yet; a tag that a user already wrote differently is kept. */
export async function insertTags(db: Kysely<DB>, names: string[]): Promise<void> {
  if (names.length === 0) return;

  await db
    .insertInto('tag')
    .values(names.map((name) => ({ name })))
    .onConflict((conflict) => conflict.column('normalizedName').doNothing())
    .execute();
}
