import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { loadConfig } from '../load-config.ts';

let secretsDir: string;

beforeEach(() => {
  secretsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'));
  fs.writeFileSync(path.join(secretsDir, 'db_password'), '  s3cret\n');
  fs.writeFileSync(path.join(secretsDir, 'jwt_private_key'), 'private-key-pem\n');
  fs.writeFileSync(path.join(secretsDir, 'jwt_public_key'), 'public-key-pem\n');
});

afterEach(() => {
  fs.rmSync(secretsDir, { recursive: true, force: true });
});

/** The config of the required variables and `overrides`; an `undefined` override removes one. */
function loadConfigWith(overrides: Record<string, string | undefined> = {}) {
  const env = {
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_NAME: 'app',
    DB_USERNAME: 'postgres',
    APP_PORT: '3000',
    ...overrides,
  };
  return loadConfig(env, secretsDir);
}

describe('loadConfig', () => {
  test('parses the variables and reads the secrets, with the defaults of the optional ones', () => {
    expect(loadConfigWith()).toEqual({
      DB_HOST: 'localhost',
      DB_PORT: 5432,
      DB_NAME: 'app',
      DB_USERNAME: 'postgres',
      DB_PASSWORD: 's3cret',
      JWT_PRIVATE_KEY: 'private-key-pem',
      JWT_PUBLIC_KEY: 'public-key-pem',
      APP_PORT: 3000,
      CORS_ORIGIN: 'http://localhost:5173',
      LOG_LEVEL: 'info',
      LOG_FORMAT: 'json',
      SLOW_QUERY_MS: 500,
      REGISTER_RATE_LIMIT_MAX: 50,
      SIGNIN_RATE_LIMIT_MAX: 10,
      SIGNIN_RATE_LIMIT_PER_ADDRESS_MAX: 100,
      AUTH_RATE_LIMIT_WINDOW_MS: 900_000,
      REDIS_URL: 'redis://localhost:6379',
      MEDIA_SERVICE_URL: 'http://media-service:3000',
      MEDIA_SERVICE_TIMEOUT_MS: 3000,
    });
  });

  test('takes LOG_LEVEL, LOG_FORMAT and SLOW_QUERY_MS when they are set', () => {
    const config = loadConfigWith({
      LOG_LEVEL: 'debug',
      LOG_FORMAT: 'pretty',
      SLOW_QUERY_MS: '200',
    });

    expect(config).toMatchObject({ LOG_LEVEL: 'debug', LOG_FORMAT: 'pretty', SLOW_QUERY_MS: 200 });
  });

  test('takes the rate limits and AUTH_RATE_LIMIT_WINDOW_MS when they are set', () => {
    const config = loadConfigWith({
      REGISTER_RATE_LIMIT_MAX: '30',
      SIGNIN_RATE_LIMIT_MAX: '5',
      SIGNIN_RATE_LIMIT_PER_ADDRESS_MAX: '1000',
      AUTH_RATE_LIMIT_WINDOW_MS: '60000',
    });

    expect(config).toMatchObject({
      REGISTER_RATE_LIMIT_MAX: 30,
      SIGNIN_RATE_LIMIT_MAX: 5,
      SIGNIN_RATE_LIMIT_PER_ADDRESS_MAX: 1000,
      AUTH_RATE_LIMIT_WINDOW_MS: 60_000,
    });
  });

  test.each(['CORS_ORIGIN', 'DOCS_ORIGIN'] as const)('keeps only the origin of %s', (name) => {
    const config = loadConfigWith({ [name]: 'https://app.example.com/books/' });

    expect(config[name]).toBe('https://app.example.com');
  });

  test('keeps the password from the secret even when DB_PASSWORD is set, so the env cannot override it', () => {
    const config = loadConfigWith({ DB_PASSWORD: 'from-env' });

    expect(config.DB_PASSWORD).toBe('s3cret');
  });

  test.each(['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USERNAME', 'APP_PORT'])(
    'throws when %s is missing',
    (name) => {
      expect(() => loadConfigWith({ [name]: undefined })).toThrow();
    }
  );

  test.each([
    ['DB_PORT', 'abc'],
    ['DB_PORT', '70000'],
    ['APP_PORT', '0'],
    ['LOG_LEVEL', 'verbose'],
    ['LOG_FORMAT', 'color'],
    ['SLOW_QUERY_MS', '-1'],
    ['CORS_ORIGIN', 'localhost:5173'],
    ['DOCS_ORIGIN', 'localhost:3001'],
    ['REGISTER_RATE_LIMIT_MAX', '0'],
    ['SIGNIN_RATE_LIMIT_MAX', '2.5'],
    ['SIGNIN_RATE_LIMIT_PER_ADDRESS_MAX', '-1'],
    ['AUTH_RATE_LIMIT_WINDOW_MS', '0'],
    ['AUTH_RATE_LIMIT_WINDOW_MS', '15m'],
    ['MEDIA_SERVICE_URL', 'media-service:3000'],
    ['MEDIA_SERVICE_TIMEOUT_MS', '0'],
  ])('throws for %s=%s', (name, value) => {
    expect(() => loadConfigWith({ [name]: value })).toThrow();
  });

  test('throws when the password secret is missing, naming the file and where it looked', () => {
    fs.rmSync(path.join(secretsDir, 'db_password'));

    expect(() => loadConfigWith()).toThrow(
      `Missing secret "db_password": no file found at ${secretsDir}/db_password. Check that the secrets are mounted in ${secretsDir}.`
    );
  });

  test.each(['jwt_private_key', 'jwt_public_key'])('throws when the %s secret is missing', (name) => {
    fs.rmSync(path.join(secretsDir, name));

    expect(() => loadConfigWith()).toThrow(`Missing secret "${name}"`);
  });

  test('throws when the password secret is a directory', () => {
    fs.rmSync(path.join(secretsDir, 'db_password'));
    fs.mkdirSync(path.join(secretsDir, 'db_password'));

    expect(() => loadConfigWith()).toThrow(
      `Could not load secret "db_password": ${secretsDir}/db_password is a directory, not a file. Check that the secrets are mounted in ${secretsDir}.`
    );
  });

  test('throws when the password secret is empty', () => {
    fs.writeFileSync(path.join(secretsDir, 'db_password'), '  \n');

    expect(() => loadConfigWith()).toThrow(/is empty/);
  });
});
