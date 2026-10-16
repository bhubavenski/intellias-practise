import { serializeError } from 'serialize-error';
import winston from 'winston';
import { CONFIG } from '../config.ts';

const { combine, timestamp, json } = winston.format;

/**
 * JSON would drop an error's message, stack and cause, which aren't enumerable: e.g. the `error`
 * that the global exception handler logs.
 */
const serializeErrors = winston.format((entry) => {
  for (const [field, value] of Object.entries(entry)) {
    if (value instanceof Error) entry[field] = serializeError(value);
  }
  return entry;
});

export const logFormat = combine(timestamp(), serializeErrors(), json());

export const logger = winston.createLogger({
  level: CONFIG.LOG_LEVEL,
  format: logFormat,
  transports: [new winston.transports.Console({ stderrLevels: ['warn', 'error'] })],
});
