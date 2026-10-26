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

The project runs in Docker Compose, from three files in [docker/](docker/). [compose.yaml](docker/compose.yaml) holds the services of every environment, and one of the other two adds what an environment needs:

| File | Adds |
|---|---|
| [compose.dev.yaml](docker/compose.dev.yaml) | Development: the backend and the frontend run the code of `backend/` and `frontend/` from the host, plus the test services. |
| [compose.prod.yaml](docker/compose.prod.yaml) | Production: images with the compiled code and only the dependencies it needs to run. |

### Development

Compose finds its files through `COMPOSE_FILE`. Set it in a `.env` file in the repo root, so that `docker compose` works from the root with the development files:

```env
COMPOSE_FILE=docker/compose.yaml:docker/compose.dev.yaml
```

The commands below assume it. To start the project for the first time:

1. Create `docker/secrets/db-password.txt` with the database password, `docker/secrets/jwt-secret.txt` with the JWT secret and `docker/secrets/storage-secret-key.txt` with MinIO's password, e.g. each with the output of `openssl rand -hex 32`. Git ignores the folder. The first build compiles MinIO from source, which takes a minute.
2. Run the migrations and load the seeds, the data the app needs such as the catalog of authors. To have readers and posts to work with, add the demo data too (see [Seeds](backend/src/db/Db.md#seeds)). `docker compose run` starts the database and MinIO first:
   ```sh
   docker compose run --rm backend npm run db:migrate
   docker compose run --rm backend npm run db:seed
   docker compose run --rm backend npm run db:seed:demo
   ```
3. Start everything:
   ```sh
   docker compose up --build
   ```

| Service | Address on the host |
|---|---|
| API | http://localhost:3000 |
| Frontend | http://localhost:5173 |
| PostgreSQL | `localhost:5433` (`5432` inside Compose) |
| MinIO | S3 API on http://localhost:9000, web console on http://localhost:9001 (user `library-community`, the password of `storage-secret-key.txt`) |
| Node's debugger | `localhost:9227`, only from this machine |

When you save a file, the backend compiles it and restarts, and Vite updates the page in the browser. A command that writes files, such as `npm run db:types` or `npm run api:generate`, runs in its container and writes them into the repo:

```sh
docker compose exec backend npm run db:update
docker compose exec frontend npm run api:generate
```

The app doesn't run the migrations on startup, and it stops when one is pending, e.g. after pulling a new one. Then `exec` has no container to run in: run them with `docker compose run --rm backend npm run db:migrate`, and start the backend again.

Each container keeps its `node_modules` in a volume, which survives a restart and a new image. Add a package from inside the container, e.g. `docker compose exec backend npm install <package>`, which updates `package.json` and `package-lock.json` in the repo too. After pulling a change to the dependencies, start with `docker compose up --build -V`: `-V` replaces those volumes with the new image's `node_modules`.

The database keeps its data in the `db-data` volume, so it survives `docker compose down`. `docker compose down -v` deletes it.

PostgreSQL sets the password from `db-password.txt` only when it creates the volume. To change the password later, either change it in the database (`ALTER USER postgres PASSWORD '...'`) and in the file, or delete the volume with `docker compose down -v`, which deletes the data too.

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

To build and start the production images, pass both files:

```sh
docker compose -f docker/compose.yaml -f docker/compose.prod.yaml up --build -d
docker compose -f docker/compose.yaml -f docker/compose.prod.yaml run --rm backend npm run db:migrate
docker compose -f docker/compose.yaml -f docker/compose.prod.yaml run --rm backend npm run db:seed
docker compose -f docker/compose.yaml -f docker/compose.prod.yaml run --rm backend npm run db:seed:demo
```

The demo readers sign in with the password of [readers.ts](backend/src/db/demo-data/readers.ts) in production too. compose.prod.yaml builds the frontend for an API on `http://localhost:3000`, and the backend allows the frontend on `http://localhost:5173`: where the app runs on other addresses, set `VITE_API_URL` and `CORS_ORIGIN` to them (see [How the frontend reaches the API](#how-the-frontend-reaches-the-api)).

### The API contract

The API is designed first, in [openapi/openapi.yaml](openapi/openapi.yaml). A change to an endpoint starts there, then:

1. **Backend:** implement it, and update the controller's tests. Every error body is `{ code, message }`, with `issues` for `INVALID_BODY`, as the spec gives it.
2. **Frontend:** regenerate the SDK with `docker compose exec frontend npm run api:generate`. It writes [frontend/app/api/generated/](frontend/app/api/generated/) with [@hey-api/openapi-ts](https://heyapi.dev), pinned to an exact version, since its 0.x releases break between minor versions. Commit the output: Docker builds the frontend from `frontend/` alone, without `openapi/`. Never edit it by hand.
3. Check the spec with `docker compose exec frontend npx @redocly/cli lint /openapi/openapi.yaml`.

The frontend calls the SDK through [app/api/client.ts](frontend/app/api/client.ts): `send` turns a call into a neverthrow `ResultAsync`, and `toResult` gives its data, or its error body typed as the spec gives it for the operation. A call can also fail without an error body: no connection, an answer that isn't JSON, or a status the spec doesn't describe ([app/api/errors.ts](frontend/app/api/errors.ts)).

### How the frontend reaches the API

The browser calls the API at `VITE_API_URL`, `http://localhost:3000`, with cookies, so that the refresh token cookie works. The frontend's dev server reads it from the `environment:` of the `frontend` service in [compose.dev.yaml](docker/compose.dev.yaml), and the production build inlines it from the build's `args:` in [compose.prod.yaml](docker/compose.prod.yaml). The API allows such requests only from `CORS_ORIGIN`, by default `http://localhost:5173`, and from the docs site's `DOCS_ORIGIN`, which compose.dev.yaml sets to `http://localhost:3001`:

- Open the frontend at `http://localhost:5173`. `http://127.0.0.1:5173` is another origin, so its requests to the API fail.
- When the frontend runs on another address, set `CORS_ORIGIN` to it in the `environment:` of the `backend` service in [compose.yaml](docker/compose.yaml).

[Auth.md](backend/src/features/auth/Auth.md#tokens) covers the tokens and the cookie.
