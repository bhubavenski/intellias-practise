import { loadEnv } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  test: {
    restoreMocks: true,
    // mode defines what ".env.{mode}" file to choose if exists
    env: loadEnv(mode, './test/', ''),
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
}));
