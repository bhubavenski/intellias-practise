# Website

This website is built using [Docusaurus](https://docusaurus.io/), a modern static website generator.

1. [Installation](#installation)
2. [Local Development](#local-development)
3. [Build](#build)
4. [Deployment](#deployment)

## Installation

Run it in the repo root, which installs the packages of every folder of the workspace:

```bash
pnpm install
```

## Local Development

```bash
pnpm start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

## Build

```bash
pnpm run build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.

## Deployment

Using SSH:

```bash
USE_SSH=true pnpm run deploy
```

Not using SSH:

```bash
GIT_USER=<Your GitHub username> pnpm run deploy
```

If you are using GitHub Pages for hosting, this command is a convenient way to build the website and push to the `gh-pages` branch.
