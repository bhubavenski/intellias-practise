import type { Knex } from 'knex';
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

/** The ids of the demo readers that exist, by name. */
export async function findDemoReaderIds(knex: Knex): Promise<Map<string, number>> {
  const rows: { id: number; name: string }[] = await knex('user')
    .select('id', 'name')
    .whereIn(
      'name',
      DEMO_READERS.map((reader) => reader.name)
    );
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
  knex: Knex
): Promise<Map<string, { id: number; createdAt: Date }>> {
  const readerIds = await findDemoReaderIds(knex);
  const rows: { id: number; createdAt: Date; author: string; title: string }[] = await knex(
    'content'
  )
    .join('post', 'post.contentId', 'content.id')
    .join('user', 'user.id', 'content.authorId')
    .select('content.id', 'content.createdAt', 'user.name as author', 'post.title')
    .whereIn('content.authorId', [...readerIds.values()])
    .whereNotNull('post.title');
  return new Map(
    rows.map((row) => [postKeyOf(row), { id: row.id, createdAt: new Date(row.createdAt) }])
  );
}
