import { describe, expect, test } from 'vitest';
import { loadServerConfig } from '../load-config';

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
