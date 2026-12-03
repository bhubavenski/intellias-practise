import { defineConfig } from '@hey-api/openapi-ts';

/**
 * Generates the API's SDK from the contract, with `pnpm run api:generate`. The output is committed,
 * so that the editor and the dev server have it without generating it first; never edit it by hand.
 */
export default defineConfig({
  input: '../../packages/openapi/openapi.yaml',
  output: 'app/api/generated',
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', '@hey-api/sdk'],
});
