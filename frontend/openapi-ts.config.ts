import { defineConfig } from '@hey-api/openapi-ts';

/**
 * Generates the API's SDK from the contract, with `npm run api:generate`. The output is committed,
 * since Docker builds the frontend without the files outside frontend/; never edit it by hand.
 */
export default defineConfig({
  input: '../openapi/openapi.yaml',
  output: 'app/api/generated',
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', '@hey-api/sdk'],
});
