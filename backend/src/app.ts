import { CONFIG } from './config.js';
import { createApp } from './create-app.js';

console.log(
  'Running the app',
  CONFIG.IN_CONTAINER ? ' IN Container' : ' OUTside Container'
);

setupServer();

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
    server.close(() => {
      console.log('server closed, port released');
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
