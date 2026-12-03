import type { Knex } from 'knex';
import type Koa from 'koa';
import { sql, type Kysely } from 'kysely';
import { err, ok, type Result } from 'neverthrow';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { logger } from '../logger.ts';
import { findPendingMigrations } from './pending-migrations.ts';
import {
  pendingMigrations,
  PORT_IN_USE,
  type PendingMigrations,
  type PortInUse,
} from './startup.errors.ts';

/**
 * Checks the connection at startup, since the pool alone would only connect on the first request.
 * A database that can't be reached is logged and thrown.
 */
export async function checkDbConnection<Db>(db: Kysely<Db>): Promise<void> {
  try {
    await sql`select 1`.execute(db);
    logger.info('[db] connected');
  } catch (error) {
    logger.error('[db] connection failed', { error });
    throw error;
  }
}

/**
 * Finds the migrations that the database hasn't run, so that the service stops before serving
 * requests that would query tables the database doesn't have yet. The migrations that the database
 * has run but the folder doesn't have, e.g. from a newer branch, don't count, so that older code
 * still starts.
 *
 * @example
 * await checkPendingMigrations(knexConfig); // ok, on a database that has run every migration
 * await checkPendingMigrations(knexConfig);
 * // err({ type: 'PENDING_MIGRATIONS', pending: ['20990101000000_create_book.ts'] }), and logged
 */
export async function checkPendingMigrations(
  knexConfig: Knex.Config
): Promise<Result<void, PendingMigrations>> {
  const pending = await findPendingMigrations(knexConfig);
  if (pending.length === 0) return ok(undefined);

  logger.error('[db] migrations are pending: run pnpm run db:migrate', { pending });
  return err(pendingMigrations(pending));
}

/**
 * Serves the app on the port, or on a free one for port `0`, once the server listens. A port that
 * another process holds is logged and returned as {@link PortInUse}; any other failure is thrown.
 *
 * @example
 * await listen(app, 3000); // ok(server)
 * await listen(app, 3000); // err(PORT_IN_USE), while the first server listens
 */
export function listen(app: Koa, port: number): Promise<Result<Server, PortInUse>> {
  return new Promise((resolve, reject) => {
    const server = app.listen(port);
    server.once('listening', () => {
      logger.info('[http] listening', { port: (server.address() as AddressInfo).port });
      resolve(ok(server));
    });
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code !== 'EADDRINUSE') {
        reject(error);
        return;
      }
      logger.error('[http] port in use: stop the process using it or change APP_PORT', { port });
      resolve(err(PORT_IN_USE));
    });
  });
}

/** Stops taking connections, and resolves once the open ones end. */
export function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

/** A service that serves its API, and that `stop()` closes, apart from the database's pool. */
export type RunningService = { server: Server; stop(): Promise<void> };

/** Why a service didn't start, apart from a database or a storage that can't be reached. */
export type StartupError = PendingMigrations | PortInUse;
