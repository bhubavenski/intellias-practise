import { sql } from 'kysely';
import { db } from '../src/db/db.js';

/** Keeps knex's own tables, and resets the ids. */
export async function resetDb(): Promise<void> {
  const { rows } = await sql<{ tablename: string }>`
    select tablename from pg_tables
    where schemaname = 'public'
      and tablename not in ('knex_migrations', 'knex_migrations_lock')
  `.execute(db);
  if (rows.length === 0) return;

  const tables = sql.join(rows.map((row) => sql.table(row.tablename)));
  await sql`truncate ${tables} restart identity cascade`.execute(db);
}
