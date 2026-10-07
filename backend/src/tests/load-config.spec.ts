import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { loadConfig, readSecret } from '../load-config.js';

let secretsDir: string;

beforeEach(() => {
  secretsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'));
  fs.writeFileSync(path.join(secretsDir, 'db_password'), '  s3cret\n');
});

afterEach(() => {
  fs.rmSync(secretsDir, { recursive: true, force: true });
});

/**
 * Use to build a valid environment for `loadConfig`.
 * @param overrides the variables to change; `undefined` removes one
 */
function envWith(overrides: Record<string, string | undefined> = {}) {
  return {
    IN_CONTAINER: 'false',
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_NAME: 'app',
    DB_USERNAME: 'postgres',
    APP_PORT: '3000',
    SECRETS_DIR: secretsDir,
    ...overrides,
  };
}

describe('loadConfig', () => {
  test('parses the variables and reads the password from the secret', () => {
    expect(loadConfig(envWith())).toEqual({
      IN_CONTAINER: false,
      DB_HOST: 'localhost',
      DB_PORT: 5432,
      DB_NAME: 'app',
      DB_USERNAME: 'postgres',
      DB_PASSWORD: 's3cret',
      APP_PORT: 3000,
      LOG_LEVEL: 'info',
      SLOW_QUERY_MS: 500,
    });
  });

  test('takes LOG_LEVEL and SLOW_QUERY_MS when they are set', () => {
    const config = loadConfig(envWith({ LOG_LEVEL: 'debug', SLOW_QUERY_MS: '200' }));

    expect(config).toMatchObject({ LOG_LEVEL: 'debug', SLOW_QUERY_MS: 200 });
  });

  test.each([
    ['true', true],
    ['1', true],
    ['yes', true],
    ['false', false],
    ['0', false],
    ['no', false],
  ])('reads IN_CONTAINER=%s as %s', (value, expected) => {
    expect(loadConfig(envWith({ IN_CONTAINER: value })).IN_CONTAINER).toBe(expected);
  });

  test('takes the password only from the secret, never from DB_PASSWORD', () => {
    const config = loadConfig(envWith({ DB_PASSWORD: 'from-env' }));

    expect(config.DB_PASSWORD).toBe('s3cret');
  });

  test.each(['IN_CONTAINER', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USERNAME', 'APP_PORT'])(
    'throws when %s is missing',
    (name) => {
      expect(() => loadConfig(envWith({ [name]: undefined }))).toThrow();
    }
  );

  test.each([
    ['IN_CONTAINER', 'maybe'],
    ['DB_PORT', 'abc'],
    ['DB_PORT', '70000'],
    ['APP_PORT', '0'],
    ['LOG_LEVEL', 'verbose'],
    ['SLOW_QUERY_MS', '-1'],
  ])('throws for %s=%s', (name, value) => {
    expect(() => loadConfig(envWith({ [name]: value }))).toThrow();
  });

  test('throws when the password secret is missing', () => {
    fs.rmSync(path.join(secretsDir, 'db_password'));

    expect(() => loadConfig(envWith())).toThrow(/Missing secret "db_password"/);
  });
});

describe('readSecret', () => {
  test('returns the file content, trimmed', () => {
    expect(readSecret('db_password', secretsDir)).toBe('s3cret');
  });

  test('throws when the file is missing', () => {
    expect(() => readSecret('api_key', secretsDir)).toThrow(/Missing secret "api_key": no file found/);
  });

  test('throws when the path is a directory', () => {
    fs.mkdirSync(path.join(secretsDir, 'api_key'));

    expect(() => readSecret('api_key', secretsDir)).toThrow(/is a directory, not a file/);
  });

  test('throws when the file is empty', () => {
    fs.writeFileSync(path.join(secretsDir, 'api_key'), '  \n');

    expect(() => readSecret('api_key', secretsDir)).toThrow(/is empty/);
  });

  test('looks in /run/secrets by default', () => {
    expect(() => readSecret('missing-secret')).toThrow('/run/secrets/missing-secret');
  });
});
