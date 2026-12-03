import { serializeError } from 'serialize-error';
import winston from 'winston';
import 'winston-daily-rotate-file';
import { z } from 'zod';

const { combine, timestamp, json, prettyPrint } = winston.format;

/** Ordered from the most to the least verbose: the logger compares by position. */
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

/**
 * The logger's settings, which it reads from the environment itself. A service adds these fields to
 * its own config schema, so that a wrong value stops it at startup with its other config errors.
 */
export const logConfigSchema = z.object({
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
});

const LOG_CONFIG = logConfigSchema.parse(process.env);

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
if (LOG_CONFIG.LOG_FORMAT === 'pretty') consoleOptions.format = prettyPrint({ colorize: true });

export const logger = winston.createLogger({
  level: LOG_CONFIG.LOG_LEVEL,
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
