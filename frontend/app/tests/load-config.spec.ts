import { describe, expect, test } from 'vitest';
import { loadConfig } from '../load-config';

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
