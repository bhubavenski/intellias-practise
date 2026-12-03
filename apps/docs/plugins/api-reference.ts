import fs from 'node:fs/promises';
import path from 'node:path';
import type {LoadContext, Plugin} from '@docusaurus/types';
import yaml from 'js-yaml';

/** The API page, at /open-api: Swagger UI over packages/openapi/openapi.yaml. */
export default function apiReferencePlugin(context: LoadContext): Plugin<OpenApiSpec> {
  const specPath = path.join(context.siteDir, '../../packages/openapi/openapi.yaml');

  return {
    name: 'api-reference',

    getPathsToWatch() {
      return [specPath];
    },

    async loadContent() {
      const spec = yaml.load(await fs.readFile(specPath, 'utf8')) as OpenApiSpec;
      if (spec.info.description) {
        spec.info.description = removeParagraphsLinkingIntoTheRepo(spec.info.description);
      }
      return spec;
    },

    async contentLoaded({content, actions}) {
      const specModule = await actions.createData('openapi.json', JSON.stringify(content));
      actions.addRoute({
        path: `${context.baseUrl}open-api`,
        component: '@site/src/components/ApiReference',
        modules: {spec: specModule},
        exact: true,
      });
    },

    // Swagger UI's dependencies expect Node's `Buffer` and `stream`, which browsers don't have.
    // `Buffer` comes from the `buffer` package. `stream` stays empty: its only user, `xml`, needs it
    // for streamed or async XML, and Swagger UI's examples never are.
    configureWebpack(_config, _isServer, {currentBundler}) {
      return {
        plugins: [new currentBundler.instance.ProvidePlugin({Buffer: ['buffer', 'Buffer']})],
        resolve: {fallback: {stream: false}},
      };
    },
  };
}

// A link like `[Auth.md](../../apps/core-service/…)` works where the spec is read in the repo, not on the
// site.
function removeParagraphsLinkingIntoTheRepo(description: string): string {
  return description
    .split('\n\n')
    .filter((paragraph) => !paragraph.includes('](../'))
    .join('\n\n');
}

type OpenApiSpec = {info: {description?: string}};
