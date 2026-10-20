# Backend

The API of Library Community, in Koa and TypeScript. To set up and run the whole project, see the [README in the repo root](../README.md).

1. [Configuration](#configuration)
2. [npm scripts](#npm-scripts)
3. [Migrations and generated types](#migrations-and-generated-types)
4. [Tests](#tests)
5. [What happens at startup](#what-happens-at-startup)
6. [Architecture guide](#architecture-guide)

## Configuration

The backend reads its configuration from environment variables, except the secrets, the database password and the JWT secret, which it reads from files in a secrets directory. Both are checked at startup (see [config.ts](./src/config.ts)): a missing or invalid value stops the app with an error that names it.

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

Secrets are never environment variables. The backend reads each one from a file in the secrets directory: `db_password`, the database password, `jwt_secret`, which signs the access and refresh tokens, and `storage_secret_key`, MinIO's password, which the backend uses as its S3 secret key. The last two are any long random strings, e.g. from `openssl rand -hex 32`.

- **In a container**, Docker Compose mounts the secrets in `/run/secrets`, the default location, so `SECRETS_DIR` isn't set. Compose takes `db_password` from `docker/secrets/db-password.txt`, and gives the same secret to PostgreSQL as its password, `jwt_secret` from `docker/secrets/jwt-secret.txt`, and `storage_secret_key` from `docker/secrets/storage-secret-key.txt`, which it gives to MinIO too.
- **On the host**, `/run/secrets` doesn't exist, so `SECRETS_DIR` points to a folder of your own that holds the secrets' files, e.g. `backend/secrets/`. A relative path is resolved from the folder the command runs in, i.e. `backend/`.

Each file holds only its value; surrounding whitespace is trimmed. The app stops at startup when the file is missing or empty, or when the path is a directory. Docker creates an empty directory there when the `file:` path in `docker-compose.yaml` doesn't exist; that path is relative to the `docker/` folder.

Folders named `secrets/` are ignored by git. Files to create:

| File | Used by |
|---|---|
| `docker/secrets/db-password.txt` | Docker Compose: PostgreSQL and the backend container |
| `docker/secrets/jwt-secret.txt` | Docker Compose: the backend container |
| `docker/secrets/storage-secret-key.txt` | Docker Compose: MinIO and the backend container |
| `backend/secrets/db_password`, `backend/secrets/jwt_secret`, `backend/secrets/storage_secret_key` | The backend on the host, with `SECRETS_DIR=./secrets` |
| `backend/test/secrets/db_password`, `backend/test/secrets/jwt_secret`, `backend/test/secrets/storage_secret_key` | The tests, with `SECRETS_DIR=./test/secrets` in `backend/test/.env`. The tests and `npm run test:db` create them. |
| `docker/secrets/db-test-password.txt` | Docker Compose: the test database. The same password as `backend/test/secrets/db_password`, created with it. |
| `docker/secrets/storage-test-secret-key.txt` | Docker Compose: the tests' MinIO. The same key as `backend/test/secrets/storage_secret_key`, created with it. |

## npm scripts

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
| `npm run db:seed` | Loads the seeds, the data the app needs such as the catalogs of authors and books, into the database. It can run again. |
| `npm run db:seed:demo` | Adds made-up readers, posts and comments to work with locally. Not for production. It can run again. |
| `npm run db:fetch-authors` | Rewrites the authors' seed file from Open Library. |
| `npm run db:fetch-books` | Rewrites the books' seed file from Open Library. |
| `npm test` | Runs the unit and the integration tests. |
| `npm run test:unit` / `npm run test:int` | Runs only the unit or only the integration tests. |
| `npm run test:db` | Creates the tests' secrets that don't exist yet, then starts the test database and the tests' MinIO, and waits until they're ready. |

## Migrations and generated types

The migrations are in [src/db/migrations](./src/db/migrations/) and run with knex. After a migration changes the schema, run `npm run db:update`: it migrates, then regenerates `src/db/schema.generated.ts` (the table types) and `src/db/constraints.generated.ts` (the unique and foreign keys) from the database. Then `npm run db:seed` loads the seeds, such as the catalogs of authors and books, and locally `npm run db:seed:demo` adds demo readers and their posts. [Db.md](./src/db/Db.md#seeds) covers the details.

## Tests

The tests run with Vitest, in two projects:

| Project | Files | Database |
|---|---|---|
| unit | `*.spec.ts` | none: the dependencies are fakes |
| integration | `*.int.spec.ts` | the test database, in a container |

Each part of the code keeps its tests in a `tests/` folder next to it.

Once, before the first run, copy [env.example](./env.example) to `backend/test/.env` and set the test database and the tests' MinIO in it:

```env
DB_PORT=5434
DB_NAME=library_community_test
SECRETS_DIR=./test/secrets
STORAGE_ENDPOINT=http://localhost:9002
```

Then:

```sh
cd backend
npm run test:db
npm test
```

The test database is the `db-test` service in [docker-compose.yaml](../docker/docker-compose.yaml): port `5434`, data kept in memory, so it starts empty every time. `docker compose up` doesn't start it. Before any test, Vitest creates the tests' secrets that don't exist yet, each with a random value, as `npm run test:db` does ([test/test-secrets.ts](./test/test-secrets.ts)). Before the integration tests, it also runs the migrations on the test database ([test/global-setup.ts](./test/global-setup.ts)), and [test/setup-integration.ts](./test/setup-integration.ts) runs around every integration test file: each test starts from empty tables ([test/reset-db.ts](./test/reset-db.ts)), and the file's database connections are closed at its end. A new integration test file needs neither. The integration test files run one at a time, since they share the database. The unit tests don't need it.

## What happens at startup

1. [config.ts](./src/config.ts) reads the environment variables and the secrets, and checks them. A missing or invalid value stops the app with an error that names it.
2. [app.ts](./src/app.ts) runs `select 1`, so that a database that can't be reached fails at startup and not on the first request.
3. It creates the images' bucket in MinIO when it doesn't exist yet. A MinIO that can't be reached stops it too.
4. The API starts listening on `APP_PORT`. If the port is taken, it says so and exits.
5. On `SIGINT` / `SIGTERM` it stops accepting requests, closes the database connections and exits.

## Architecture guide

The code is documented in markdown files next to it. This readme is the entry point:

- [Features](./src/features/Features.md): the modules the code is organized into
- [Repo layer](./src/lib/repo/Repo.md): how features read and write the database
- [Database](./src/db/Db.md): the database, its generated types and the migrations
- [openapi/openapi.yaml](../openapi/openapi.yaml), in the repo root: the API's contract, in OpenAPI 3.1. The backend implements it, and the frontend's SDK is generated from it, so a change to an endpoint starts there. Check it with `npx @redocly/cli lint openapi/openapi.yaml` from the repo root.
