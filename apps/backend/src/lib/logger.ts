import { serializeError } from 'serialize-error';
import winston from 'winston';
import 'winston-daily-rotate-file';
import { CONFIG } from '../config.ts';

const { combine, timestamp, json, prettyPrint } = winston.format;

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

/** The format of every transport: one JSON line an entry. */
export const logFormat = combine(timestamp(), serializeErrors(), json());

/** With LOG_FORMAT=pretty, the console prints each entry indented and in color, for a developer to read. */
const consoleOptions: winston.transports.ConsoleTransportOptions = { stderrLevels: ['error'] };
if (CONFIG.LOG_FORMAT === 'pretty') consoleOptions.format = prettyPrint({ colorize: true });

export const logger = winston.createLogger({
  level: CONFIG.LOG_LEVEL,
  format: logFormat,
  transports: [
    new winston.transports.Console(consoleOptions),
    new winston.transports.DailyRotateFile({
      filename: './logs/combined-%DATE%.log',
    }),
    new winston.transports.DailyRotateFile({
      filename: './logs/errors-%DATE%.log',
      level: 'error',
    }),
  ],
});
