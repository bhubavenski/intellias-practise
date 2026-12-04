import winston from 'winston';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { logFormat } from '../logger.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

/** What the logger of a fresh import of logger.ts prints to the console for an entry. */
async function consoleLineWith(logFormatName: string): Promise<string> {
  vi.stubEnv('LOG_FORMAT', logFormatName);
  vi.resetModules();
  const fresh = await import('../logger.ts');
  const console = fresh.logger.transports.find(
    (transport) => transport instanceof winston.transports.Console
  );
  const entry = fresh.logFormat.transform({ level: 'info', message: 'started', port: 3000 });
  if (typeof entry === 'boolean') throw new Error('The format dropped the entry');
  const printed = console?.format ? console.format.transform(entry) : entry;
  if (typeof printed === 'boolean') throw new Error('The console dropped the entry');
  return printed[Symbol.for('message')] as string;
}

/** The JSON line that winston writes for an entry. */
function formatLine(entry: Record<string, unknown>): Record<string, unknown> {
  const formatted = logFormat.transform({ level: 'error', message: 'failed', ...entry });
  if (typeof formatted === 'boolean') throw new Error('The format dropped the entry');
  return JSON.parse(formatted[Symbol.for('message')] as string);
}

describe('logFormat', () => {
  test("writes an error's message, stack and cause", () => {
    const cause = new Error('connection refused');
    const error = new Error('user.create failed', { cause });

    const line = formatLine({ error });

    expect(line.error).toMatchObject({
      message: 'user.create failed',
      stack: expect.stringContaining('user.create failed'),
      cause: { message: 'connection refused' },
    });
  });

  test("keeps an error's own fields, such as a database error's code", () => {
    const error = Object.assign(new Error('duplicate key'), { code: '23505' });

    const line = formatLine({ error });

    expect(line.error).toMatchObject({ message: 'duplicate key', code: '23505' });
  });

  test('adds a timestamp to the level, the message and the context', () => {
    const line = formatLine({ path: '/me' });

    expect(line).toEqual({
      level: 'error',
      message: 'failed',
      path: '/me',
      timestamp: expect.any(String),
    });
  });
});

describe('the console', () => {
  test('prints each entry as one JSON line by default', async () => {
    const line = await consoleLineWith('json');

    expect(line).not.toContain('\n');
  });

  test('prints each entry indented over several lines with LOG_FORMAT=pretty', async () => {
    const line = await consoleLineWith('pretty');

    expect(line.split('\n').length).toBeGreaterThan(1);
  });
});
