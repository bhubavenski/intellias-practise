# syntax=docker/dockerfile:1
# Built from the repo root, which holds the workspace's one lockfile
FROM node:24-alpine AS base
WORKDIR /repo
COPY package.json ./
RUN npm install --global "$(node --print "require('./package.json').packageManager")"

# Keeps only catalog-service and its part of the lockfile, so that a change in another package's
# dependencies doesn't install the service's again
FROM base AS pruned
RUN npm install --global "turbo@$(node --print "require('./package.json').devDependencies.turbo")"
COPY . ./
RUN turbo prune @library-community/catalog-service --docker

FROM base AS dependencies
COPY --from=pruned /repo/out/json/ ./
RUN pnpm install --frozen-lockfile

# compose.dev.yaml mounts apps/catalog-service/ over /repo/apps/catalog-service, so a change restarts the app without
# a new image
FROM dependencies AS development
COPY --from=pruned /repo/out/full/ ./
# Node, knex, the seed scripts and Vitest import @library-community/service-lib from its .ts files,
# so a change in the package needs no build
ENV NODE_OPTIONS=--conditions=development
WORKDIR /repo/apps/catalog-service
EXPOSE 3000
CMD ["pnpm", "run", "dev"]

# Turborepo compiles service-lib, then the service, which imports service-lib's compiled files.
# With the secrets that compose.prod.yaml passes, it takes the compiled code from the team's
# Remote Cache when an earlier build of this image, on any machine, compiled the same sources;
# without them, it compiles the code here. --only leaves out api:generate, whose files are
# committed and whose contracts this image doesn't have.
FROM development AS build
RUN --mount=type=secret,id=turbo_token,env=TURBO_TOKEN \
    --mount=type=secret,id=turbo_teamid,env=TURBO_TEAMID \
    --mount=type=secret,id=turbo_signature_key,env=TURBO_REMOTE_CACHE_SIGNATURE_KEY \
    pnpm exec turbo run build --only --filter=@library-community/service-lib && \
    pnpm exec turbo run build --only --filter=@library-community/catalog-service

# The service's files and only the packages it needs to run, with no links into the workspace
FROM dependencies AS production-dependencies
COPY --from=pruned /repo/out/full/ ./
COPY --from=build /repo/packages/service-lib/dist ./packages/service-lib/dist
RUN pnpm --filter @library-community/catalog-service deploy --prod /prod/catalog-service

# The TypeScript sources stay next to dist/: the knex CLI runs the migrations and the seed runner the
# seeds from them, and the app looks there for the migrations it hasn't run. It has pnpm, which runs
# them by hand in production.
FROM base AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --from=production-dependencies /prod/catalog-service ./
COPY --from=build /repo/apps/catalog-service/dist ./dist
EXPOSE 3000
CMD ["node", "dist/src/app.js"]
