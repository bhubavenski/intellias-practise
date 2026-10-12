import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: 'jsdom',
    // The Playwright tests run with `npm run test:e2e`.
    exclude: [...configDefaults.exclude, 'e2e/**'],
    env: {
      VITE_API_URL: 'http://localhost:3000',
    },
  },
});
