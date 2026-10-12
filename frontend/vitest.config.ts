import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: 'jsdom',
    env: {
      VITE_API_URL: 'http://localhost:3000',
    },
  },
});
