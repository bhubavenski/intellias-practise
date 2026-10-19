import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { loadConfig } from '../load-config.js';

let secretsDir: string;

beforeEach(() => {
  secretsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'));
  fs.writeFileSync(path.join(secretsDir, 'db_password'), '  s3cret\n');
  fs.writeFileSync(path.join(secretsDir, 'jwt_secret'), 'jwt-s3cret\n');
  fs.writeFileSync(path.join(secretsDir, 'storage_secret_key'), 'storage-s3cret\n');
});

afterEach(() => {
  fs.rmSync(secretsDir, { recursive: true, force: true });
});

/** An override of `undefined` removes the variable. */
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
  test('parses the variables and reads the secrets, with the defaults of the optional ones', () => {
    expect(loadConfig(envWith())).toEqual({
      IN_CONTAINER: false,
      DB_HOST: 'localhost',
      DB_PORT: 5432,
      DB_NAME: 'app',
      DB_USERNAME: 'postgres',
      DB_PASSWORD: 's3cret',
      JWT_SECRET: 'jwt-s3cret',
      APP_PORT: 3000,
      CORS_ORIGIN: 'http://localhost:5173',
      LOG_LEVEL: 'info',
      SLOW_QUERY_MS: 500,
      AUTH_RATE_LIMIT_MAX: 10,
      AUTH_RATE_LIMIT_WINDOW_MS: 900_000,
      STORAGE_ENDPOINT: 'http://localhost:9000',
      STORAGE_ACCESS_KEY: 'library-community',
      STORAGE_SECRET_KEY: 'storage-s3cret',
      STORAGE_BUCKET: 'images',
    });
  });

  test('takes the storage settings when they are set', () => {
    const config = loadConfig(
      envWith({
        STORAGE_ENDPOINT: 'http://storage:9000',
        STORAGE_ACCESS_KEY: 'backend',
        STORAGE_BUCKET: 'covers',
      })
    );

    expect(config).toMatchObject({
      STORAGE_ENDPOINT: 'http://storage:9000',
      STORAGE_ACCESS_KEY: 'backend',
      STORAGE_BUCKET: 'covers',
    });
  });

  test('takes LOG_LEVEL and SLOW_QUERY_MS when they are set', () => {
    const config = loadConfig(envWith({ LOG_LEVEL: 'debug', SLOW_QUERY_MS: '200' }));

    expect(config).toMatchObject({ LOG_LEVEL: 'debug', SLOW_QUERY_MS: 200 });
  });

  test('takes AUTH_RATE_LIMIT_MAX and AUTH_RATE_LIMIT_WINDOW_MS when they are set', () => {
    const config = loadConfig(envWith({ AUTH_RATE_LIMIT_MAX: '1000', AUTH_RATE_LIMIT_WINDOW_MS: '60000' }));

    expect(config).toMatchObject({ AUTH_RATE_LIMIT_MAX: 1000, AUTH_RATE_LIMIT_WINDOW_MS: 60_000 });
  });

  test('keeps only the origin of CORS_ORIGIN', () => {
    const config = loadConfig(envWith({ CORS_ORIGIN: 'https://app.example.com/books/' }));

    expect(config.CORS_ORIGIN).toBe('https://app.example.com');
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

  test('keeps the password from the secret even when DB_PASSWORD is set, so the env cannot override it', () => {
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
    ['CORS_ORIGIN', 'localhost:5173'],
    ['AUTH_RATE_LIMIT_MAX', '0'],
    ['AUTH_RATE_LIMIT_MAX', '2.5'],
    ['AUTH_RATE_LIMIT_WINDOW_MS', '0'],
    ['AUTH_RATE_LIMIT_WINDOW_MS', '15m'],
    ['STORAGE_ENDPOINT', 'storage:9000'],
    ['STORAGE_BUCKET', 'ab'],
  ])('throws for %s=%s', (name, value) => {
    expect(() => loadConfig(envWith({ [name]: value }))).toThrow();
  });

  test('throws when the storage secret key is missing', () => {
    fs.rmSync(path.join(secretsDir, 'storage_secret_key'));

    expect(() => loadConfig(envWith())).toThrow(/Missing secret "storage_secret_key"/);
  });

  test('throws when the password secret is missing', () => {
    fs.rmSync(path.join(secretsDir, 'db_password'));

    expect(() => loadConfig(envWith())).toThrow(/Missing secret "db_password"/);
  });

  test('throws when the JWT secret is missing', () => {
    fs.rmSync(path.join(secretsDir, 'jwt_secret'));

    expect(() => loadConfig(envWith())).toThrow(/Missing secret "jwt_secret"/);
  });

  test('throws when the password secret is a directory', () => {
    fs.rmSync(path.join(secretsDir, 'db_password'));
    fs.mkdirSync(path.join(secretsDir, 'db_password'));

    expect(() => loadConfig(envWith())).toThrow(/is a directory, not a file/);
  });

  test('throws when the password secret is empty', () => {
    fs.writeFileSync(path.join(secretsDir, 'db_password'), '  \n');

    expect(() => loadConfig(envWith())).toThrow(/is empty/);
  });

  test("looks for the secret in /run/secrets when SECRETS_DIR isn't set", () => {
    expect(() => loadConfig(envWith({ SECRETS_DIR: undefined }))).toThrow('/run/secrets/db_password');
  });
});
