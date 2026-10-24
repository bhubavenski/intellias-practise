import type { Kysely } from 'kysely';
import type { DB } from '../generated/schema.generated.ts';
import { DEMO_READERS } from './readers.ts';
import type { DemoPostRef } from './posts.ts';

const HOUR_MS = 60 * 60 * 1000;

/** The demo seeds make up readers with a known password, which a production database must not get. */
export function refuseInProduction(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'The demo seeds add readers with a known password; they do not run in production'
    );
  }
}

export function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * HOUR_MS);
}

export function hoursAfter(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS);
}

/** The ids of the demo readers, by name. Stops when there are none, since the readers seed hasn't run. */
export async function findDemoReaderIds(db: Kysely<DB>): Promise<Map<string, number>> {
  const rows = await db
    .selectFrom('user')
    .select(['id', 'name'])
    .where(
      'name',
      'in',
      DEMO_READERS.map((reader) => reader.name)
    )
    .execute();
  if (rows.length === 0) {
    throw new Error('Could not find the demo readers: run the readers seed before it first');
  }
  return new Map(rows.map((row) => [row.name, row.id]));
}

export function idOf(ids: Map<string, number>, key: string, what: string): number {
  const id = ids.get(key);
  if (id === undefined) {
    throw new Error(`Could not find the ${what} "${key}": run the seeds before it first`);
  }
  return id;
}

export function postKeyOf({ author, title }: DemoPostRef): string {
  return `${author}/${title}`;
}

/** The demo readers' titled posts, by `postKeyOf`, with when they were published. */
export async function findDemoPosts(
  db: Kysely<DB>
): Promise<Map<string, { id: number; createdAt: Date }>> {
  const readerIds = await findDemoReaderIds(db);
  const rows = await db
    .selectFrom('content')
    .innerJoin('post', 'post.contentId', 'content.id')
    .innerJoin('user', 'user.id', 'content.authorId')
    .select(['content.id', 'content.createdAt', 'user.name as author', 'post.title'])
    .where('content.authorId', 'in', [...readerIds.values()])
    .where('post.title', 'is not', null)
    .execute();
  return new Map(
    rows.map((row) => [
      postKeyOf({ author: row.author, title: row.title! }),
      { id: row.id, createdAt: new Date(row.createdAt) },
    ])
  );
}
