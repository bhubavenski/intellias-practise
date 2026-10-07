# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

The repo is a monorepo:

| Folder | What it holds |
|---|---|
| `backend/` | The API: Koa, TypeScript, PostgreSQL through Kysely, migrations with knex. |
| `frontend/` | The client: React, TypeScript, Vite. For now it's the starting template. |
| `docker/` | Docker Compose for the whole system: backend, frontend and PostgreSQL. |

1. [Requirements](#requirements)
2. [Configuration](#configuration)
3. [Running the project](#running-the-project)
4. [Migrations and generated types](#migrations-and-generated-types)
5. [Tests](#tests)
6. [What happens at startup](#what-happens-at-startup)
7. [Architecture guide](#architecture-guide)

## Requirements

- Node.js 22.18 or newer (24 recommended). The npm scripts run `.ts` files directly, which needs Node's built-in type stripping.
- Docker with Compose v2, for running in containers.
- PostgreSQL, only when the database runs on the host instead of in a container.

## Configuration

The backend reads its configuration from environment variables, except the database password, which it reads from a file in a secrets directory. Both are checked at startup (see [config.ts](./src/config.ts)): a missing or invalid value stops the app with an error that names it.

### Environment variables

[env.example](./env.example) lists every variable, with what it sets and its default. To run the backend on the host, copy it and fill in the values:

```sh
cd backend
cp env.example .env.local
```

Where the values come from depends on how the backend runs:

| Running | Source |
|---|---|
| On the host | `backend/.env.local`. Every npm script that starts the app or touches the database loads it with `node --env-file-if-exists=.env.local`. A variable already set in the shell wins over the file. |
| In a container | The `environment:` section of the `backend` service in [docker-compose.yaml](../docker/docker-compose.yaml). `.env.local` isn't copied into the image. |
| Tests | `backend/test/.env`, loaded by [vitest.config.ts](./vitest.config.ts). |

Env files are ignored by git (`*.env*` in `.gitignore`), so each developer creates their own from `env.example`.

### Secrets directory

The database password is never an environment variable. The backend reads it from a file named `db_password` in the secrets directory:

- **In a container**, Docker Compose mounts the secret at `/run/secrets/db_password`, the default location, so `SECRETS_DIR` isn't set. Compose takes the value from `docker/secrets/db-password.txt`, and gives the same secret to PostgreSQL as its password.
- **On the host**, `/run/secrets` doesn't exist, so `SECRETS_DIR` points to a folder of your own that holds a `db_password` file, e.g. `backend/secrets/db_password`. A relative path is resolved from the folder the command runs in, i.e. `backend/`.

The file holds only the password; surrounding whitespace is trimmed. The app stops at startup when the file is missing or empty, or when the path is a directory. Docker creates an empty directory there when the `file:` path in `docker-compose.yaml` doesn't exist; that path is relative to the `docker/` folder.

Folders named `secrets/` are ignored by git. Files to create:

| File | Used by |
|---|---|
| `docker/secrets/db-password.txt` | Docker Compose: PostgreSQL and the backend container |
| `backend/secrets/db_password` | The backend on the host, with `SECRETS_DIR=./secrets` |
| `backend/test/secrets/db_password` | The tests, with `SECRETS_DIR=./test/secrets` in `backend/test/.env` |
| `docker/secrets/db-test-password.txt` | Docker Compose: the test database. The same password as `backend/test/secrets/db_password`. |

## Running the project

The backend and the database can each run on the host or in a container. Pick a setup:

| Setup | Backend | Database | When |
|---|---|---|---|
| [Everything in containers](#everything-in-containers) | container | container | The closest to production; nothing to install but Docker. |
| [Backend on the host, database in a container](#backend-on-the-host-database-in-a-container) | host | container | Day-to-day development: fast restarts and the debugger, without installing PostgreSQL. |
| [Everything on the host](#everything-on-the-host) | host | host | When PostgreSQL is already installed. |

The app doesn't run the migrations on startup: run them once the database is up, and after pulling new ones (see [Migrations and generated types](#migrations-and-generated-types)).

### Everything in containers

Docker Compose looks for its file through `COMPOSE_FILE`, which a `.env` file in the repo root can set, so that `docker compose` works from the root:

```env
COMPOSE_FILE=docker/docker-compose.yaml
```

Without it, pass the file to every command: `docker compose -f docker/docker-compose.yaml ...`.

1. Create `docker/secrets/db-password.txt` with the database password.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   With `--watch`, Compose copies changed files into the containers and restarts them:
   ```sh
   docker compose up --build --watch
   ```
3. Run the migrations from the host, against the database container (port `5433` on the host). They need `backend/.env.local`, copied from [env.example](./env.example) as it is, and `backend/secrets/db_password` with the same password as `db-password.txt`:
   ```sh
   cd backend
   npm install
   npm run db:migrate
   ```

| Service | Address on the host |
|---|---|
| API | http://localhost:3000 |
| Frontend | http://localhost:5173 |
| PostgreSQL | `localhost:5433` (`5432` inside Compose) |

The database keeps its data in the `db-data` volume, so it survives `docker compose down`. `docker compose down -v` deletes it.

PostgreSQL sets the password from `db-password.txt` only when it creates the volume. To change the password later, either change it in the database (`ALTER USER postgres PASSWORD '...'`) and in the file, or delete the volume with `docker compose down -v`, which deletes the data too.

### Backend on the host, database in a container

1. Create `docker/secrets/db-password.txt`, and `backend/secrets/db_password` with the same password.
2. Start only the database:
   ```sh
   docker compose up db
   ```
3. Copy [env.example](./env.example) to `backend/.env.local`. Its values are for this setup: `DB_HOST=localhost`, `DB_PORT=5433`.
4. Install, migrate and start:
   ```sh
   cd backend
   npm install
   npm run db:migrate
   npm run dev
   ```

### Everything on the host

1. Make sure PostgreSQL is running and the database in `DB_NAME` exists.
2. Copy [env.example](./env.example) to `backend/.env.local`, and set `DB_PORT` to the port of your PostgreSQL (usually `5432`) and `DB_USERNAME` to its user.
3. Create `backend/secrets/db_password` with that user's password.
4. Install, migrate and start, as above.

The frontend runs on its own:

```sh
cd frontend
npm install
npm run dev
```

### npm scripts of the backend

| Script | What it does |
|---|---|
| `npm run dev` | Compiles in watch mode and restarts the app on every change. Run `npm run build` once before, so that `dist/` exists. |
| `npm run start` | Builds and starts the app once. The container runs this. |
| `npm run start:debug` | Like `start`, with the debugger on port `9227`. |
| `npm run build` | Deletes `dist/` and compiles. |
| `npm run db:migrate` | Runs the pending migrations. |
| `npm run db:rollback` | Undoes the last batch of migrations. |
| `npm run db:types` | Regenerates the database types and the constraint catalog from the database. |
| `npm run db:update` | `db:migrate`, then `db:types`. |
| `npm test` | Runs the unit and the integration tests. |
| `npm run test:unit` / `npm run test:int` | Runs only the unit or only the integration tests. |
| `npm run test:db` | Starts the test database and waits until it's ready. |

## Migrations and generated types

The migrations are in [src/db/migrations](./src/db/migrations/) and run with knex. After a migration changes the schema, run `npm run db:update`: it migrates, then regenerates `src/db/schema.generated.ts` (the table types) and `src/db/constraints.generated.ts` (the unique and foreign keys) from the database. [Db.md](./src/db/Db.md) covers the details.

## Tests

The tests run with Vitest, in two projects:

| Project | Files | Database |
|---|---|---|
| unit | `*.spec.ts` | none: the dependencies are fakes |
| integration | `*.int.spec.ts` | the test database, in a container |

Each part of the code keeps its tests in a `tests/` folder next to it.

Once, before the first run:

1. Create `backend/test/secrets/db_password` and `docker/secrets/db-test-password.txt`, with the same password.
2. Copy [env.example](./env.example) to `backend/test/.env` and set the test database in it:
   ```env
   DB_PORT=5434
   DB_NAME=library_community_test
   SECRETS_DIR=./test/secrets
   ```

Then:

```sh
cd backend
npm run test:db
npm test
```

The test database is the `db-test` service in [docker-compose.yaml](../docker/docker-compose.yaml): port `5434`, data kept in memory, so it starts empty every time. `docker compose up` doesn't start it. Before the integration tests, Vitest runs the migrations on it ([test/global-setup.ts](./test/global-setup.ts)), and every integration test starts from empty tables ([test/reset-db.ts](./test/reset-db.ts)). The integration test files run one at a time, since they share the database. The unit tests don't need it.

## What happens at startup

1. [config.ts](./src/config.ts) reads the environment variables and the `db_password` secret, and checks them. A missing or invalid value stops the app with an error that names it.
2. [app.ts](./src/app.ts) runs `select 1`, so that a database that can't be reached fails at startup and not on the first request.
3. The API starts listening on `APP_PORT`. If the port is taken, it says so and exits.
4. On `SIGINT` / `SIGTERM` it stops accepting requests, closes the database connections and exits.

## Architecture guide

The code is documented in markdown files next to it. This readme is the entry point:

- [Database](./src/db/Db.md): the database, its generated types and the migrations
