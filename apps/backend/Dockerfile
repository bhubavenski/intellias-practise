# Built from the repo root, which holds the workspace's one lockfile
FROM node:24-alpine AS base
WORKDIR /repo
COPY package.json ./
RUN npm install --global "$(node --print "require('./package.json').packageManager")"

# Keeps only the backend and its part of the lockfile, so that a change in another package's
# dependencies doesn't install the backend's again
FROM base AS pruned
RUN npm install --global "turbo@$(node --print "require('./package.json').devDependencies.turbo")"
COPY . ./
RUN turbo prune @library-community/backend --docker

FROM base AS dependencies
COPY --from=pruned /repo/out/json/ ./
RUN pnpm install --frozen-lockfile

# compose.dev.yaml mounts apps/backend/ over /repo/apps/backend, so a change restarts the app without
# a new image
FROM dependencies AS development
COPY --from=pruned /repo/out/full/ ./
# Node, knex, the seed scripts and Vitest import @library-community/service-lib from its .ts files,
# so a change in the package needs no build
ENV NODE_OPTIONS=--conditions=development
WORKDIR /repo/apps/backend
EXPOSE 3000
CMD ["pnpm", "run", "dev"]

# The backend and the packages it imports, in the order they depend on each other
FROM development AS build
RUN pnpm --filter "@library-community/backend..." run build

# The backend's files and only the packages it needs to run, with no links into the workspace
FROM dependencies AS production-dependencies
COPY --from=pruned /repo/out/full/ ./
RUN pnpm --filter @library-community/service-lib run build
RUN pnpm --filter @library-community/backend deploy --prod /prod/backend

# The TypeScript sources stay next to dist/: the knex CLI runs the migrations and the seed runner the
# seeds from them, and the app looks there for the migrations it hasn't run. It has pnpm, which runs
# them by hand in production.
FROM base AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --from=production-dependencies /prod/backend ./
COPY --from=build /repo/apps/backend/dist ./dist
EXPOSE 3000
CMD ["node", "dist/src/app.js"]
