import { CONFIG } from '../config.js';
import { LOG_LEVELS } from '../load-config.js';

type LogLevel = (typeof LOG_LEVELS)[number];

function log(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>
) {
  if (LOG_LEVELS.indexOf(level) < LOG_LEVELS.indexOf(CONFIG.LOG_LEVEL)) return;
  if (context) console[level](message, context);
  else console[level](message);
}

/** Leveled logging; drops levels below LOG_LEVEL. Put details in `context`. */
export const logger = {
  debug: (message: string, context?: Record<string, unknown>) =>
    log('debug', message, context),
  info: (message: string, context?: Record<string, unknown>) =>
    log('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) =>
    log('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) =>
    log('error', message, context),
};
