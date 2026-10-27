# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

The repo is a monorepo:

| Folder | What it holds |
|---|---|
| `backend/` | The API: Koa, TypeScript, PostgreSQL through Kysely, migrations with knex. Its configuration, scripts and tests are in [backend/Readme.md](backend/Readme.md). |
| `frontend/` | The client: React Router in framework mode (server-side rendering), TypeScript, Tailwind. |
| `openapi/` | [openapi.yaml](openapi/openapi.yaml): the API's contract, in OpenAPI 3.1. The backend implements it, and the frontend's SDK is generated from it. See [The API contract](#the-api-contract). |
| `docker/` | Docker Compose for the whole system: backend, frontend, PostgreSQL and MinIO. |

1. [Requirements](#requirements)
2. [Running the project](#running-the-project)

## Requirements

The project needs two things on your machine:

- Docker with Compose v2. The app, its tests and its commands run in containers, so neither Node.js nor PostgreSQL is needed on the host.
- Node.js 24, only for your editor: its type checking and autocomplete read `node_modules`, so run `npm install` in `backend/` and `frontend/` on the host as well. The containers keep their own `node_modules`, built for Linux, and never use these.

## Running the project

The project runs in Docker Compose, from [compose.yaml](docker/compose.yaml) with the services of every environment and [compose.dev.yaml](docker/compose.dev.yaml) or [compose.prod.yaml](docker/compose.prod.yaml) with what an environment adds, and [compose.demo.yaml](docker/compose.demo.yaml) can go on top of either (see [Demo](#demo)). [Docker setup](docs/i18n/en/docusaurus-plugin-content-docs/current/04-advanced-guides/docker.mdx) explains how the services, the images and the code mounted from the host work, why, and when each mode is useful.

### Development

Compose finds its files through `COMPOSE_FILE`. Set it in a `.env` file in the repo root, so that `docker compose` works from the root with the development files:

```env
COMPOSE_FILE=docker/compose.yaml:docker/compose.dev.yaml
```

The commands below assume it. To start the project for the first time:

1. Create `docker/secrets/db-password.txt` with the database password, `docker/secrets/jwt-secret.txt` with the JWT secret and `docker/secrets/storage-secret-key.txt` with MinIO's password, e.g. each with the output of `openssl rand -hex 32`. Git ignores the folder. The first build compiles MinIO from source, which takes a minute.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   Before the backend starts, the `migrate` service runs the migrations and loads the seeds (see [Seeds](backend/src/db/Db.md#seeds)). It does so on every start, so a migration that came with a `git pull` is applied too.

The frontend is on http://localhost:5173 and the API on http://localhost:3000. [Configuration](docs/i18n/en/docusaurus-plugin-content-docs/current/02-getting-started/configuration.mdx) lists the other ports, the variables and the secrets.

When you save a file, the backend compiles it and restarts, and Vite updates the page in the browser. A command that writes files, such as `npm run db:types` or `npm run api:generate`, runs in its container and writes them into the repo:

```sh
docker compose exec backend npm run db:update
docker compose exec frontend npm run api:generate
```

### Tests

The tests run in containers of the `test` profile, which `docker compose up` doesn't start:

| Command | What it runs |
|---|---|
| `docker compose run --rm backend-test` | The backend's unit and integration tests, against a test database and a MinIO of their own (see [Tests](backend/Readme.md#tests)). |
| `docker compose run --rm --no-deps frontend npm test` | The frontend's unit tests, with Vitest: components and hooks in jsdom, with the API faked. |
| `docker compose run --rm e2e` | The end-to-end tests, with Playwright, in [frontend/e2e/](frontend/e2e/): a real browser against the frontend and the API. |

The tests' secrets are committed in [docker/test-secrets/](docker/test-secrets/): only the test containers use them, and those keep no data.

The end-to-end tests describe every behavior of a page, one test per behavior, so their names read as its documentation: `docker compose run --rm e2e npx playwright test --list` prints them. More about them:

- They start the development backend and run in its network, with a Vite dev server of their own, so that the frontend and the API are both on `localhost`, as in a browser on the host.
- They register real users, named `Playwright…` and `Читател…`, in the development database. To delete them: `delete from "user" where name like 'Playwright%' or name like 'Читател%';`. They sign up and sign in more often than the API's rate limit allows by default, so compose.dev.yaml raises it with `AUTH_RATE_LIMIT_MAX`.
- The failures that the API can't be made to produce on demand (a lost connection, a 500, an answer that isn't JSON, too many attempts) are faked in the browser, with `page.route`.
- After a run, `frontend/playwright-report/index.html` shows each step of a failed test, with a trace.

### Production

Production runs no `migrate` service, unless [Demo](#demo) adds it: run the migrations and the seeds by hand before starting, with the commands of the Production tab in [Installation](docs/i18n/en/docusaurus-plugin-content-docs/current/02-getting-started/installation.mdx).

The demo readers sign in with the password of [readers.ts](backend/src/db/demo-data/readers.ts) in production too. compose.prod.yaml builds the frontend for an API on `http://localhost:3000`, and the backend allows the frontend on `http://localhost:5173`: where the app runs on other addresses, set `VITE_API_URL` and `CORS_ORIGIN` to them (see [How the frontend reaches the API](#how-the-frontend-reaches-the-api)).

### Demo

[compose.demo.yaml](docker/compose.demo.yaml) goes on top of either environment, for looking around the app or showing it to others:

- Its `migrate` service runs the migrations and loads the seeds and the demo data on every start, in production too.
- The frontend's server fills in the forms that would start empty with sample data, such as a demo reader's name and password on Log in. It reads `PREFILL_FORMS` when it starts, so the environment's own images run the demo.
- It runs as a project of its own, `library-community-demo`, with a database and a storage of its own, on the ports of the environment it's added to.

Stop the environment's containers first, then start the demo:

```sh
docker compose down
docker compose -f docker/compose.yaml -f docker/compose.dev.yaml -f docker/compose.demo.yaml up --build
```

With `compose.prod.yaml` in place of `compose.dev.yaml`, it runs the production images. To start the demo by default, add `:docker/compose.demo.yaml` to `COMPOSE_FILE` in `.env`.

### The API contract

The API is designed first, in [openapi/openapi.yaml](openapi/openapi.yaml). A change to an endpoint starts there, then:

1. **Backend:** implement it, and update the controller's tests. Every error body is `{ code, message }`, with `issues` when the body, query or headers fail validation, as the spec gives it.
2. **Frontend:** regenerate the SDK with `docker compose exec frontend npm run api:generate`. It writes [frontend/app/api/generated/](frontend/app/api/generated/) with [@hey-api/openapi-ts](https://heyapi.dev), pinned to an exact version, since its 0.x releases break between minor versions. Commit the output: Docker builds the frontend from `frontend/` alone, without `openapi/`. Never edit it by hand.
3. Check the spec with `docker compose exec frontend npx @redocly/cli lint /openapi/openapi.yaml`.

The frontend calls the SDK through [app/api/client.ts](frontend/app/api/client.ts): `send` turns a call into a neverthrow `ResultAsync`, and `toResult` gives its data, or its error body typed as the spec gives it for the operation. A call can also fail without an error body: no connection, an answer that isn't JSON, or a status the spec doesn't describe ([app/api/errors.ts](frontend/app/api/errors.ts)).

### How the frontend reaches the API

The browser calls the API at `VITE_API_URL`, `http://localhost:3000`, with cookies, so that the refresh token cookie works. The frontend's dev server reads it from the `environment:` of the `frontend` service in [compose.dev.yaml](docker/compose.dev.yaml), and the production build inlines it from the build's `args:` in [compose.prod.yaml](docker/compose.prod.yaml). The API allows such requests only from `CORS_ORIGIN`, by default `http://localhost:5173`, and from the docs site's `DOCS_ORIGIN`, which compose.dev.yaml sets to `http://localhost:3001`:

- Open the frontend at `http://localhost:5173`. `http://127.0.0.1:5173` is another origin, so its requests to the API fail.
- When the frontend runs on another address, set `CORS_ORIGIN` to it in the `environment:` of the `backend` service in [compose.yaml](docker/compose.yaml).

[Auth.md](backend/src/features/auth/Auth.md#tokens) covers the tokens and the cookie.
