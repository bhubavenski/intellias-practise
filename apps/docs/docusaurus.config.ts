import type * as Preset from '@docusaurus/preset-classic';
import type { Config, PluginConfig } from '@docusaurus/types';
import { themes as prismThemes } from 'prism-react-renderer';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
  title: 'Library Community Docs',
  tagline: 'books are cool',
  favicon: 'img/favicon.ico',

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  // Set the production url of your site here
  url: 'https://your-docusaurus-site.example.com',
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl: '/',

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: 'facebook', // Usually your GitHub org/user name.
  projectName: 'docusaurus', // Usually your repo name.

  onBrokenLinks: 'throw',

  plugins: [
    './plugins/api-reference.ts',
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'code-reference',
        path: 'code-reference',
        routeBasePath: 'code-reference',
        sidebarPath: './code-reference-sidebars.ts',
      },
    ],
    codeReferencePlugin('backend', {
      name: 'Backend',
      tsconfig: '../backend/tsconfig.json',
      entryPoint: '../backend/src',
      exclude: [
        '**/db/migrations/**',
        '**/db/seeds/**',
        '**/db/demo-seeds/**',
        '**/db/demo-data/**',
        '**/db/scripts/**',
        '**/db/generated/**',
      ],
    }),
    codeReferencePlugin('frontend', {
      name: 'Frontend',
      tsconfig: '../frontend/tsconfig.json',
      entryPoint: '../frontend/app',
      exclude: ['**/api/generated/**'],
    }),
  ],

  // Bulgarian pages live in docs/, English ones in i18n/en/docusaurus-plugin-content-docs/current/.
  i18n: {
    defaultLocale: 'bg',
    locales: ['bg', 'en'],
    localeConfigs: {
      bg: {label: 'Български'},
      en: {label: 'English'},
    },
  },
  markdown: {
    mermaid: true,
  },

  themes: [
    '@docusaurus/theme-mermaid',
    [
      '@easyops-cn/docusaurus-search-local',
      {
        // The search has no Bulgarian, and with English alone it drops every Cyrillic letter.
        // Russian's word endings are close enough to find most Bulgarian forms of a word.
        language: ['ru', 'en'],
        indexBlog: false,
      },
    ],
  ],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            'https://github.com/facebook/docusaurus/tree/main/packages/create-docusaurus/templates/shared/',
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    // Replace with your project's social card
    image: 'img/docusaurus-social-card.jpg',
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: 'LibraryCommunity Docs',
      logo: {
        alt: 'LibraryCommunity Logo',
        src: 'img/logo.svg',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'tutorialSidebar',
          position: 'left',
          label: 'Tutorial',
        },
        {
          type: 'docSidebar',
          sidebarId: 'codeReferenceSidebar',
          docsPluginId: 'code-reference',
          position: 'left',
          label: 'Code reference',
        },
        { to: '/open-api', label: 'OpenAPI', position: 'left' },
        {
          type: 'localeDropdown',
          position: 'right',
        },
        {
          href: 'https://github.com/facebook/docusaurus',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;

// TypeDoc's pages for one package, generated into code-reference/<id> on every start and build,
// next to the sidebar that code-reference-sidebars.ts reads.
function codeReferencePlugin(
  id: 'backend' | 'frontend',
  {name, tsconfig, entryPoint, exclude}: CodeReferenceSource,
): PluginConfig {
  return [
    'docusaurus-plugin-typedoc',
    {
      id,
      name,
      tsconfig,
      entryPoints: [entryPoint],
      entryPointStrategy: 'expand',
      exclude: ['**/tests/**', '**/*.spec.ts', '**/*.spec.tsx', '**/*.script.ts', ...exclude],
      out: `code-reference/${id}`,
      docsPath: 'code-reference',
      readme: 'none',
      // The packages' typechecks catch the type errors. The frontend's route types exist only after
      // its `react-router typegen`, and without them TypeDoc would stop instead of generating.
      skipErrorChecking: true,
      // Some exported values have a type their module doesn't export, such as a repo's class
      validation: {notExported: false},
    },
  ];
}

type CodeReferenceSource = {
  name: string;
  tsconfig: string;
  entryPoint: string;
  exclude: string[];
};
