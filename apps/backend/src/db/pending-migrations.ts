import knex, { type Knex } from 'knex';

/**
 * The migrations in the configured folder that the database hasn't run. The ones that the database
 * has run but the folder doesn't have, e.g. from a newer branch, are left out instead of failing,
 * so that older code still starts.
 */
export async function findPendingMigrations(config: Knex.Config): Promise<string[]> {
  const migrator = knex(config);
  try {
    // knex types list() as any.
    const [, pending]: [unknown, MigrationFile[]] = await migrator.migrate.list({
      disableMigrationsListValidation: true,
    });
    return pending.map((migration) => migration.file);
  } finally {
    await migrator.destroy();
  }
}

/** How knex's folder source lists a migration file. */
type MigrationFile = { file: string; directory: string };
