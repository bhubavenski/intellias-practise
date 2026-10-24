FROM node:24-alpine AS dependencies
WORKDIR /app
COPY ./package.json ./package-lock.json ./
RUN npm ci

# compose.dev.yaml mounts backend/ over /app, so a change restarts the app without a new image
FROM dependencies AS development
COPY . ./
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM dependencies AS build
COPY . ./
RUN npm run build

FROM node:24-alpine AS production-dependencies
WORKDIR /app
COPY ./package.json ./package-lock.json ./
RUN npm ci --omit=dev

# The TypeScript sources stay next to dist/: the knex CLI runs the migrations and the seed runner the
# seeds from them, and the app looks there for the migrations it hasn't run
FROM node:24-alpine AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY . ./
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/src/app.js"]
