import { loadEnv } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  test: {
    restoreMocks: true,
    // mode defines what ".env.{mode}" file to choose if exists
    env: {
      ...loadEnv(mode, './test/', ''),
      // Far above what the tests send; the rate limit's own tests give createApp a small one.
      AUTH_RATE_LIMIT_MAX: '1000000',
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
          globalSetup: ['./test/secrets-setup.ts'],
          exclude: [...configDefaults.exclude, 'src/**/*.int.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/**/*.int.spec.ts'],
          globalSetup: ['./test/secrets-setup.ts', './test/global-setup.ts'],
          setupFiles: ['./test/setup-integration.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
}));
