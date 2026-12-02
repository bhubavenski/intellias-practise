# Built from the repo root, which holds the workspace's one lockfile
FROM node:24-alpine AS base
WORKDIR /repo
COPY package.json ./
RUN npm install --global "$(node --print "require('./package.json').packageManager")"

# Keeps only core-service and its part of the lockfile, so that a change in another package's
# dependencies doesn't install core-service's again
FROM base AS pruned
RUN npm install --global "turbo@$(node --print "require('./package.json').devDependencies.turbo")"
COPY . ./
RUN turbo prune @library-community/core-service --docker

FROM base AS dependencies
COPY --from=pruned /repo/out/json/ ./
RUN pnpm install --frozen-lockfile

# compose.dev.yaml mounts apps/core-service/ over /repo/apps/core-service, so a change restarts the app without
# a new image
FROM dependencies AS development
COPY --from=pruned /repo/out/full/ ./
# Node, knex, the seed scripts and Vitest import @library-community/service-lib from its .ts files,
# so a change in the package needs no build
ENV NODE_OPTIONS=--conditions=development
WORKDIR /repo/apps/core-service
EXPOSE 3000
CMD ["pnpm", "run", "dev"]

# core-service and the packages it imports, in the order they depend on each other
FROM development AS build
RUN pnpm --filter "@library-community/core-service..." run build

# core-service's files and only the packages it needs to run, with no links into the workspace
FROM dependencies AS production-dependencies
COPY --from=pruned /repo/out/full/ ./
RUN pnpm --filter @library-community/service-lib run build
RUN pnpm --filter @library-community/core-service deploy --prod /prod/core-service

# The TypeScript sources stay next to dist/: the knex CLI runs the migrations and the seed runner the
# seeds from them, and the app looks there for the migrations it hasn't run. It has pnpm, which runs
# them by hand in production.
FROM base AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --from=production-dependencies /prod/core-service ./
COPY --from=build /repo/apps/core-service/dist ./dist
EXPOSE 3000
CMD ["node", "dist/src/app.js"]
