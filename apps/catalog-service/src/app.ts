import { logger, type RunningService } from '@library-community/service-lib';
import { CONFIG } from './config.ts';
import { db } from './db/db.ts';
import { startService } from './start-service.ts';

(await startService(CONFIG.APP_PORT)).match(stopOnSignals, () => process.exit(1));

/** Stops the service and closes the database's pool on Ctrl+C and on `docker stop`. */
function stopOnSignals(service: RunningService) {
  process.on('SIGINT', () => stop(service, 'SIGINT'));
  process.on('SIGTERM', () => stop(service, 'SIGTERM'));
}

async function stop(service: RunningService, signal: NodeJS.Signals) {
  logger.info('[app] closing the server', { signal });
  try {
    await service.stop();
    await db.destroy();
    logger.info('[db] connections closed');
  } finally {
    process.exit(0);
  }
}
