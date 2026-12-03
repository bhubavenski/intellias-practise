import { defineConfig } from '@hey-api/openapi-ts';

/**
 * Generates the types of media-service's internal routes from their contract, with
 * `pnpm run api:generate`; the image client's calls use them. The output is committed, so that the
 * service runs without generating it first; never edit it by hand. Only the types: the generator's
 * fetch client fails core-service's stricter type checks. The imports end in `.ts`, since Node runs
 * the sources without compiling them.
 */
export default defineConfig({
  input: '../media-service/openapi.internal.yaml',
  output: { path: 'src/features/image-client/generated', importFileExtension: '.ts' },
  plugins: ['@hey-api/typescript'],
});
