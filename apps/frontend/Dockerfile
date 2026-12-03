# syntax=docker/dockerfile:1
# Built from the repo root, which holds the workspace's one lockfile
FROM node:24-alpine AS base
WORKDIR /repo
COPY package.json ./
RUN npm install --global "$(node --print "require('./package.json').packageManager")"

# Keeps only the frontend and its part of the lockfile, so that a change in another package's
# dependencies doesn't install the frontend's again
FROM base AS pruned
RUN npm install --global "turbo@$(node --print "require('./package.json').devDependencies.turbo")"
COPY . ./
RUN turbo prune @library-community/frontend --docker

FROM base AS dependencies
COPY --from=pruned /repo/out/json/ ./
RUN pnpm install --frozen-lockfile

# Turborepo builds the frontend, and takes the build from the team's Remote Cache when an earlier
# build of this image had the same sources and VITE_API_URL, as the services' build stage does.
# --only leaves out api:generate, whose files are committed.
FROM dependencies AS build
ARG VITE_API_URL
COPY --from=pruned /repo/out/full/ ./
RUN --mount=type=secret,id=turbo_token,env=TURBO_TOKEN \
    --mount=type=secret,id=turbo_teamid,env=TURBO_TEAMID \
    --mount=type=secret,id=turbo_signature_key,env=TURBO_REMOTE_CACHE_SIGNATURE_KEY \
    pnpm exec turbo run build --only --filter=@library-community/frontend

# The dev server: compose.dev.yaml mounts apps/frontend/ over /repo/apps/frontend, and Vite picks up
# the changes
FROM dependencies AS development
COPY --from=pruned /repo/out/full/ ./
WORKDIR /repo/apps/frontend
EXPOSE 5173
CMD ["pnpm", "run", "dev", "--host", "0.0.0.0", "--port", "5173"]

# The frontend's package.json and only the packages it needs to run, with no links into the
# workspace
FROM dependencies AS production-dependencies
COPY --from=pruned /repo/out/full/ ./
RUN pnpm --filter @library-community/frontend deploy --prod /prod/frontend

# The end-to-end tests, run by compose.dev.yaml. The image has the browsers of its Playwright version,
# so its tag follows the version of @playwright/test.
FROM mcr.microsoft.com/playwright:v1.65.1-noble AS e2e
WORKDIR /repo
COPY package.json ./
RUN npm install --global "$(node --print "require('./package.json').packageManager")"
COPY --from=pruned /repo/out/json/ ./
RUN pnpm install --frozen-lockfile
COPY --from=pruned /repo/out/full/ ./
WORKDIR /repo/apps/frontend
CMD ["pnpm", "exec", "playwright", "test"]

FROM node:24-alpine AS production
WORKDIR /app
COPY --from=production-dependencies /prod/frontend/package.json ./
COPY --from=production-dependencies /prod/frontend/node_modules ./node_modules
COPY --from=build /repo/apps/frontend/build ./build
CMD ["npm", "run", "start"]
