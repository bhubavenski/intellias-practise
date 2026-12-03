import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { loadConfig } from '../load-config.ts';

let secretsDir: string;

beforeEach(() => {
  secretsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'));
  fs.writeFileSync(path.join(secretsDir, 'db_password'), '  s3cret\n');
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
    DB_NAME: 'catalog',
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
      DB_NAME: 'catalog',
      DB_USERNAME: 'postgres',
      DB_PASSWORD: 's3cret',
      JWT_PUBLIC_KEY: 'public-key-pem',
      APP_PORT: 3000,
      CORS_ORIGIN: 'http://localhost:5173',
      LOG_LEVEL: 'info',
      LOG_FORMAT: 'json',
      SLOW_QUERY_MS: 500,
      REDIS_URL: 'redis://localhost:6379',
      CORE_SERVICE_URL: 'http://core-service:3000',
      CORE_SERVICE_TIMEOUT_MS: 3000,
    });
  });

  test("needs no jwt_private_key secret, since the service only checks core-service's tokens", () => {
    expect(loadConfigWith()).not.toHaveProperty('JWT_PRIVATE_KEY');
  });

  test('takes where core-service is and how long to wait for it when they are set', () => {
    const config = loadConfigWith({
      CORE_SERVICE_URL: 'http://localhost:3010',
      CORE_SERVICE_TIMEOUT_MS: '500',
    });

    expect(config).toMatchObject({ CORE_SERVICE_URL: 'http://localhost:3010', CORE_SERVICE_TIMEOUT_MS: 500 });
  });

  test.each([
    ['CORE_SERVICE_URL', 'core-service:3000'],
    ['CORE_SERVICE_TIMEOUT_MS', '0'],
    ['REDIS_URL', 'localhost:6379'],
  ])('throws for %s=%s', (name, value) => {
    expect(() => loadConfigWith({ [name]: value })).toThrow();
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

  test.each(['db_password', 'jwt_public_key'])('throws when the %s secret is missing', (name) => {
    fs.rmSync(path.join(secretsDir, name));

    expect(() => loadConfigWith()).toThrow(`Missing secret "${name}"`);
  });
});
