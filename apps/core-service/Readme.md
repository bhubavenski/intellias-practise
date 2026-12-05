# core-service

The API of Library Community, in Koa and TypeScript. To set up and run the whole project, see the [README in the repo root](../../README.md).

1. [Configuration](#configuration)
2. [Scripts](#scripts)
3. [Migrations and generated types](#migrations-and-generated-types)
4. [Tests](#tests)
5. [What happens at startup](#what-happens-at-startup)
6. [Architecture guide](#architecture-guide)

## Configuration

core-service reads its configuration from environment variables, and its secrets from files. Both are checked at startup (see [config.ts](./src/config.ts)): a missing or invalid value stops the app with an error that names it.

### Environment variables

The `environment:` of the `core-service` service in [compose.yaml](../../deployments/docker/compose.yaml) sets the variables, and a comment there explains the optional ones with their defaults. [compose.dev.yaml](../../deployments/docker/compose.dev.yaml) adds the development values, and its `core-service-test` service sets the tests' own. In Kubernetes, the `env:` of core-service's container sets the same variables, each value as a string (`'5432'`, not `5432`).

### Secrets

Secrets are never environment variables. core-service reads each one from its file in `/run/secrets`:

- `db_password` is the database password, which PostgreSQL gets too.
- `jwt_private_key` is the RSA private key, in PEM, that signs the access and refresh tokens. Only core-service gets it.
- `jwt_public_key` is its public key, which checks the tokens. Every service that checks a token gets it.

Each file holds only its value; surrounding whitespace is trimmed. The app stops at startup when a file is missing or empty, or when the path is a directory, and the error names the file and the folder it looked in.

The files get into `/run/secrets` in one of two ways:

- **Docker Compose** mounts them from `deployments/docker/secrets/`, which git ignores, so each developer creates the files (see the [README](../../README.md#development)). The tests take theirs from `deployments/docker/test-secrets/`, which is committed. When the `file:` path of a secret in the Compose file doesn't exist, Docker mounts an empty directory in its place; that path is relative to the `deployments/docker/` folder.
- **Kubernetes** mounts them from a `Secret` whose keys are the file names above, created from the same files and mounted as a volume at `/run/secrets`:
  ```sh
  kubectl create secret generic library-community-secrets \
    --from-file=db_password=deployments/docker/secrets/db-password.txt \
    --from-file=jwt_private_key=deployments/docker/secrets/jwt-private-key.pem \
    --from-file=jwt_public_key=deployments/docker/secrets/jwt-public-key.pem \
    --from-file=storage_secret_key=deployments/docker/secrets/storage-secret-key.txt
  ```
  The same `Secret` holds `storage_secret_key`, MinIO's password, for the Pods of MinIO and media-service; core-service's Pod mounts only its three keys. Kubernetes stores the values in base64 but writes them decoded into the files, so core-service reads them as they are. core-service's image is Alpine, where `/var/run` links to `/run`, so the service account token that Kubernetes mounts at `/var/run/secrets/kubernetes.io/serviceaccount` would land inside the same folder. core-service doesn't call the Kubernetes API, so its Pod sets `automountServiceAccountToken: false`.

## Scripts

The scripts run in core-service's container: `docker compose exec core-service pnpm run <script>`, or `docker compose run --rm core-service pnpm run <script>` when core-service isn't running, e.g. because a migration is pending.

| Script | What it does |
|---|---|
| `pnpm run dev` | Compiles and restarts the app on every change under `src/`, with the debugger on port `9227`. The development container runs this. |
| `pnpm run build` | Deletes `dist/` and compiles. |
| `pnpm run check:cycles` | Fails when modules import each other in a circle, which can leave an import undefined while the app starts. It runs [madge](https://github.com/pahen/madge) over `src/`. |
| `pnpm run lint` | Fails when a file's declarations are out of order: imports, runtime code, exported types, then the types only the file uses. |
| `pnpm run lint:fix` | Puts the declarations in that order. |
| `pnpm run db:create` | Creates the database `DB_NAME` when the server doesn't have it. PostgreSQL creates only its own `postgres` database by itself, so the `migrate` service runs this before the migrations. |
| `pnpm run db:migrate` | Runs the pending migrations. |
| `pnpm run db:rollback` | Undoes the last batch of migrations. |
| `pnpm run db:types` | Regenerates the database types and the constraint catalog from the database. |
| `pnpm run db:update` | `db:migrate`, then `db:types`. |
| `pnpm run db:seed` | Loads the seeds, the data the app needs such as the tags offered before users add their own, into the database. It can run again. |
| `pnpm run db:seed:demo` | Adds made-up readers, posts and comments, so that the app has something to show. It needs catalog-service's seeds first, for the copies of the books and the authors. It can run again. |
| `pnpm test` | Runs the unit and the integration tests. |
| `pnpm run test:unit` / `pnpm run test:int` | Runs only the unit or only the integration tests. |
| `pnpm run test:container` | Runs on the host, not in a container: builds the `core-service-test` image and runs the tests in it, measuring their coverage, through Turborepo, which replays the last passing run's output when nothing that the tests read has changed (see [Tests](../../README.md#tests) in the root readme). |

## Migrations and generated types

The migrations are in [src/db/migrations](./src/db/migrations/) and run with knex. After a migration changes the schema, run `pnpm run db:update`: it migrates, then regenerates `src/db/generated/schema.generated.ts` (the table types) and `src/db/generated/constraints.generated.ts` (the unique and foreign keys) from the database. Then `pnpm run db:seed` loads the seeds, such as the tags, and `pnpm run db:seed:demo` adds demo readers and their posts. [Db.md](./src/db/Db.md#seeds) covers the details.

## Tests

The tests run with Vitest, in two projects:

| Project | Files | Database |
|---|---|---|
| unit | `*.spec.ts` | none: the dependencies are fakes |
| integration | `*.int.spec.ts` | the test database, in a container |

Each part of the code keeps its tests in a `tests/` folder next to it.

The tests run in the `core-service-test` service of [compose.dev.yaml](../../deployments/docker/compose.dev.yaml), against the test database and the tests' Redis, which Compose starts first:

```sh
docker compose run --rm core-service-test
docker compose run --rm core-service-test pnpm run test:unit
```

The test database is the `db-test` service, with its data kept in memory, so it starts empty every time. `docker compose up` doesn't start it. Before the integration tests, Vitest runs the migrations on the test database ([test/global-setup.ts](./test/global-setup.ts)), and [test/setup-integration.ts](./test/setup-integration.ts) runs around every integration test file: each test starts from empty tables ([test/reset-db.ts](./test/reset-db.ts)), and the file's database connections are closed at its end. A new integration test file needs neither. The integration test files run one at a time, since they share the database. The unit tests don't need it.

## What happens at startup

1. [config.ts](./src/config.ts) reads the environment variables and the secrets, and checks them. A missing or invalid value stops the app with an error that names it.
2. [start-service.ts](./src/start-service.ts) runs `select 1`, so that a database that can't be reached fails at startup and not on the first request.
3. It starts connecting to Redis, which keeps the rate limits' counts and the queues of the events that the services send each other. A Redis that can't be reached doesn't stop it: it tries again until Redis answers, and meanwhile `/register` and `/signin` answer 500.
4. Once Redis answers, it starts the [outbox](./src/features/outbox/Outbox.md) relay, which sends the events to the queues of the services that read them every second. Until then the events wait in the outbox.
5. The API starts listening on `APP_PORT`. If the port is taken, it says so and exits.
6. On `SIGINT` / `SIGTERM` it stops accepting requests, stops the relay once its round ends, closes the database and Redis connections and exits.

## Architecture guide

The code is documented in markdown files next to it. This readme is the entry point:

- [Features](./src/features/Features.md): the modules the code is organized into
- [Repo layer](./src/lib/repo/Repo.md): how features read and write the database
- [Database](./src/db/Db.md): the database, its generated types and the migrations
- [openapi.yaml](./openapi.yaml): core-service's contract, in OpenAPI 3.1. `pnpm --filter @library-community/openapi run bundle` joins it with media-service's and catalog-service's into the contract that the frontend's SDK is generated from, so a change to an endpoint starts here. Check it with `pnpm --filter @library-community/openapi run lint`.
- [openapi.internal.yaml](./openapi.internal.yaml): the routes under `/internal/` that catalog-service calls, which the gateway answers with 404, so that only the services' own network reaches them. catalog-service generates its client's types from it.
