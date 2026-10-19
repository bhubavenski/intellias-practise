# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

The repo is a monorepo:

| Folder | What it holds |
|---|---|
| `backend/` | The API: Koa, TypeScript, PostgreSQL through Kysely, migrations with knex. Its configuration, scripts and tests are in [backend/Readme.md](backend/Readme.md). |
| `frontend/` | The client: React Router in framework mode (server-side rendering), TypeScript, Tailwind. |
| `openapi/` | [openapi.yaml](openapi/openapi.yaml): the API's contract, in OpenAPI 3.1. The backend implements it, and the frontend's SDK is generated from it. See [The API contract](#the-api-contract). |
| `docker/` | Docker Compose for the whole system: backend, frontend and PostgreSQL. |

1. [Requirements](#requirements)
2. [Running the project](#running-the-project)

## Requirements

- Node.js 22.18 or newer (24 recommended). The npm scripts run `.ts` files directly, which needs Node's built-in type stripping.
- Docker with Compose v2, for running in containers.
- PostgreSQL 18 or newer, only when the database runs on the host instead of in a container. A migration renames NOT NULL constraints, which have names only since PostgreSQL 18.

## Running the project

The backend and the database can each run on the host or in a container. Pick a setup:

| Setup | Backend | Database | When |
|---|---|---|---|
| [Everything in containers](#everything-in-containers) | container | container | The closest to production; nothing to install but Docker. |
| [Backend on the host, database in a container](#backend-on-the-host-database-in-a-container) | host | container | Day-to-day development: fast restarts and the debugger, without installing PostgreSQL. |
| [Everything on the host](#everything-on-the-host) | host | host | When PostgreSQL is already installed. |

The app doesn't run the migrations on startup: run them once the database is up, and after pulling new ones. Then load the seeds, the data the app needs such as the catalog of authors, with `npm run db:seed`, which can run again after pulling a new one. To have readers and posts to work with, add the demo data with `npm run db:seed:demo` (see [Seeds](backend/src/db/Db.md#seeds)).

### Everything in containers

Docker Compose looks for its file through `COMPOSE_FILE`, which a `.env` file in the repo root can set, so that `docker compose` works from the root:

```env
COMPOSE_FILE=docker/docker-compose.yaml
```

Without it, pass the file to every command: `docker compose -f docker/docker-compose.yaml ...`.

1. Create `docker/secrets/db-password.txt` with the database password, `docker/secrets/jwt-secret.txt` with the JWT secret, and `docker/secrets/storage-secret-key.txt` with MinIO's password. The first `docker compose up` builds MinIO from source, which takes a minute.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   With `--watch`, Compose copies changed files into the containers and restarts them:
   ```sh
   docker compose up --build --watch
   ```
3. Run the migrations and the seeds from the host, against the database container (port `5433` on the host). They need `backend/.env.local`, copied from [env.example](backend/env.example) as it is, `backend/secrets/db_password` with the same password as `db-password.txt`, and `backend/secrets/storage_secret_key` with the same key as `storage-secret-key.txt`, next to `backend/secrets/jwt_secret`:
   ```sh
   cd backend
   npm install
   npm run db:migrate
   npm run db:seed
   npm run db:seed:demo
   ```

| Service | Address on the host |
|---|---|
| API | http://localhost:3000 |
| Frontend | http://localhost:5173 |
| PostgreSQL | `localhost:5433` (`5432` inside Compose) |
| MinIO | S3 API on http://localhost:9000, web console on http://localhost:9001 (user `library-community`, the password of `storage-secret-key.txt`) |

The frontend container runs the Vite dev server. With `--watch`, Compose copies every changed file from `frontend/` into it, and the page updates in the browser without a restart; a change to `package.json` or `package-lock.json` rebuilds the image instead, to install the dependencies. Without `--watch`, the container keeps the files it was built with. The container and `npm run dev` on the host both use port `5173`, so stop one before starting the other: with both running, `localhost:5173` reaches the dev server on the host.

To check the production build, run it on the host: `npm run build` and `npm run start` in `frontend/`. The default target of [frontend/Dockerfile](frontend/Dockerfile) builds that image too; Compose picks the `development` target.

The database keeps its data in the `db-data` volume, so it survives `docker compose down`. `docker compose down -v` deletes it.

PostgreSQL sets the password from `db-password.txt` only when it creates the volume. To change the password later, either change it in the database (`ALTER USER postgres PASSWORD '...'`) and in the file, or delete the volume with `docker compose down -v`, which deletes the data too.

### Backend on the host, database in a container

1. Create `docker/secrets/db-password.txt`, and `backend/secrets/db_password` with the same password. Do the same for MinIO's password, with `docker/secrets/storage-secret-key.txt` and `backend/secrets/storage_secret_key`. Create `backend/secrets/jwt_secret` too.
2. Start only the database and MinIO:
   ```sh
   docker compose up db storage
   ```
3. Copy [env.example](backend/env.example) to `backend/.env.local`. Its values are for this setup: `DB_HOST=localhost`, `DB_PORT=5433`.
4. Install, migrate, seed and start:
   ```sh
   cd backend
   npm install
   npm run db:migrate
   npm run db:seed
   npm run db:seed:demo
   npm run dev
   ```

### Everything on the host

1. Make sure PostgreSQL is running and the database in `DB_NAME` exists. The images still need MinIO: start it with `docker compose up storage`, after creating `docker/secrets/storage-secret-key.txt`.
2. Copy [env.example](backend/env.example) to `backend/.env.local`, and set `DB_PORT` to the port of your PostgreSQL (usually `5432`) and `DB_USERNAME` to its user.
3. Create `backend/secrets/db_password` with that user's password, `backend/secrets/storage_secret_key` with the same key as `storage-secret-key.txt`, and `backend/secrets/jwt_secret`.
4. Install, migrate, seed and start, as above.

### Frontend

The frontend runs on its own, with any of the setups above:

```sh
cd frontend
npm install
npm run dev
```

### Frontend tests

| Command | What it runs |
|---|---|
| `npm test` | The unit tests, with Vitest: components and hooks in jsdom, with the API faked. |
| `npm run test:e2e` | The end-to-end tests, with Playwright, in [frontend/e2e/](frontend/e2e/): a real browser against the frontend and the API. |

The end-to-end tests describe every behavior of a page, one test per behavior, so their names read as its documentation: `npx playwright test --list` prints them.

Before the first run, install the browser: `npx playwright install chromium`. Then:

1. Start the API and its database, e.g. `docker compose up`. The tests register real users, named `Playwright…` and `Читател…`, in that database; to delete them: `delete from "user" where name like 'Playwright%' or name like 'Читател%';`. They sign up and sign in more often than the API's rate limit allows by default, so Compose raises it with `AUTH_RATE_LIMIT_MAX`; an API started another way needs it raised too (see [env.example](backend/env.example)).
2. Run `npm run test:e2e` in `frontend/`. It uses the frontend at `http://localhost:5173`, the one Compose runs, or starts `npm run dev` when nothing is there.
3. After a failure, `npx playwright show-report` shows each step, with a trace.

The failures the API can't be made to produce on demand (a lost connection, a 500, an answer that isn't JSON, too many attempts) are faked in the browser, with `page.route`. `E2E_BASE_URL` and `E2E_API_URL` point the tests at another frontend or API; the frontend has to be on the API's `CORS_ORIGIN`.

### The API contract

The API is designed first, in [openapi/openapi.yaml](openapi/openapi.yaml). A change to an endpoint starts there, then:

1. **Backend:** implement it, and update the controller's tests. Every error body is `{ code, message }`, with `issues` for `INVALID_BODY`, as the spec gives it.
2. **Frontend:** regenerate the SDK with `npm run api:generate` in `frontend/`. It writes [frontend/app/api/generated/](frontend/app/api/generated/) with [@hey-api/openapi-ts](https://heyapi.dev), pinned to an exact version, since its 0.x releases break between minor versions. Commit the output: Docker builds the frontend from `frontend/` alone, without `openapi/`. Never edit it by hand.
3. Check the spec with `npx @redocly/cli lint openapi/openapi.yaml` from the repo root.

The frontend calls the SDK through [app/api/client.ts](frontend/app/api/client.ts): `send` turns a call into a neverthrow `ResultAsync`, and `toResult` gives its data, or its error body typed as the spec gives it for the operation. A call can also fail without an error body: no connection, an answer that isn't JSON, or a status the spec doesn't describe ([app/api/errors.ts](frontend/app/api/errors.ts)).

### How the frontend reaches the API

The browser calls the API at `VITE_API_URL`, `http://localhost:3000` (see [env.example](frontend/env.example)), with cookies, so that the refresh token cookie works. The API allows such requests only from `CORS_ORIGIN`, by default `http://localhost:5173`:

- Open the frontend at `http://localhost:5173`. `http://127.0.0.1:5173` is another origin, so its requests to the API fail.
- When the frontend runs on another address, set `CORS_ORIGIN` to it: in `backend/.env.local` on the host, or in the `environment:` of the `backend` service in [docker-compose.yaml](docker/docker-compose.yaml).

[Auth.md](backend/src/features/auth/Auth.md#tokens) covers the tokens and the cookie.
