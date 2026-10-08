import { sql } from 'kysely';
import { CONFIG } from './config.js';
import { createApp } from './create-app.js';
import { db } from './db/db.js';

console.log(
  'Running the app',
  CONFIG.IN_CONTAINER ? ' IN Container' : ' OUTside Container'
);

await setupDbConnection();
setupServer();

/** Checks the connection at startup; the pool alone would only connect on the first request. */
async function setupDbConnection() {
  try {
    await sql`select 1`.execute(db);
    console.log('✅ Database connected');
  } catch (error) {
    console.log('❌ DATABASE CONNECTION ERROR');
    console.log(error);
    throw error;
  }
}

function setupServer() {
  const app = createApp();

  const port = CONFIG.APP_PORT;

  const server = app.listen(port, () => {
    console.log('server is listening at port', port);
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `❌ Port ${port} is already in use. Stop the process using it or change APP_PORT.`
      );
      process.exit(1);
    }

    throw error;
  });

  function shutdown(signal: string) {
    console.log(`${signal} received, closing server...`);
    server.close(async () => {
      console.log('server closed, port released');
      try {
        await db.destroy();
        console.log('database connections closed');
      } finally {
        process.exit(0);
      }
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
