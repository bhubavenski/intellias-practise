FROM node:24-alpine AS development-dependencies-env
COPY ./package.json package-lock.json /app/
WORKDIR /app
RUN npm ci

FROM node:24-alpine AS production-dependencies-env
COPY ./package.json package-lock.json /app/
WORKDIR /app
RUN npm ci --omit=dev

FROM node:24-alpine AS build-env
ARG VITE_API_URL
COPY . /app/
COPY --from=development-dependencies-env /app/node_modules /app/node_modules
WORKDIR /app
RUN npm run build

# The dev server: compose.dev.yaml mounts frontend/ over /app, and Vite picks up the changes
FROM node:24-alpine AS development
COPY --from=development-dependencies-env /app/node_modules /app/node_modules
COPY . /app/
WORKDIR /app
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# The end-to-end tests, run by compose.dev.yaml. The image has the browsers of its Playwright version,
# so its tag follows the version of @playwright/test.
FROM mcr.microsoft.com/playwright:v1.64.0-noble AS e2e
WORKDIR /app
COPY ./package.json package-lock.json ./
RUN npm ci
COPY . ./
CMD ["npx", "playwright", "test"]

FROM node:24-alpine AS production
COPY ./package.json package-lock.json /app/
COPY --from=production-dependencies-env /app/node_modules /app/node_modules
COPY --from=build-env /app/build /app/build
WORKDIR /app
CMD ["npm", "run", "start"]
