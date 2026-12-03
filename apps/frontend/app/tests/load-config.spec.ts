import { describe, expect, test } from 'vitest';
import { loadConfig, loadServerConfig } from '../load-config';

describe('loadConfig', () => {
  test('parses the variables, and drops the ones it does not use', () => {
    const config = loadConfig({ VITE_API_URL: 'http://localhost:3000', MODE: 'development', DEV: true });

    expect(config).toEqual({ VITE_API_URL: 'http://localhost:3000' });
  });

  test('drops the trailing slashes of VITE_API_URL, and keeps its path', () => {
    const config = loadConfig({ VITE_API_URL: 'https://example.com/api//' });

    expect(config.VITE_API_URL).toBe('https://example.com/api');
  });

  test('throws when VITE_API_URL is missing', () => {
    expect(() => loadConfig({})).toThrow(/VITE_API_URL/);
  });

  test.each(['localhost:3000', 'ftp://example.com', 'not a url', ''])(
    'throws for VITE_API_URL=%j',
    (value) => {
      expect(() => loadConfig({ VITE_API_URL: value })).toThrow(/VITE_API_URL/);
    }
  );
});

describe('loadServerConfig', () => {
  test('turns PREFILL_FORMS off when it is missing, and drops the variables it does not use', () => {
    const config = loadServerConfig({ PATH: '/usr/local/bin', NODE_ENV: 'production' });

    expect(config).toEqual({ PREFILL_FORMS: false });
  });

  test.each([
    { value: 'true', prefills: true },
    { value: 'false', prefills: false },
  ])('reads PREFILL_FORMS=$value as $prefills', ({ value, prefills }) => {
    const config = loadServerConfig({ PREFILL_FORMS: value });

    expect(config.PREFILL_FORMS).toBe(prefills);
  });

  test('throws for PREFILL_FORMS="sometimes"', () => {
    expect(() => loadServerConfig({ PREFILL_FORMS: 'sometimes' })).toThrow(/PREFILL_FORMS/);
  });
});
