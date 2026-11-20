import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    restoreMocks: true,
    env: {
      // Far above what the tests send; the rate limit's own tests give createApp a small one.
      AUTH_RATE_LIMIT_MAX: '1000000',
      DOCS_ORIGIN: 'http://localhost:3001',
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
          exclude: [...configDefaults.exclude, 'src/**/*.int.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/**/*.int.spec.ts'],
          globalSetup: ['./test/global-setup.ts'],
          setupFiles: ['./test/setup-integration.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
});
