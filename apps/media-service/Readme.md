# media-service

The service that uploads, processes and serves the images of Library Community, such as a post's cover or a user's avatar, in Koa and TypeScript. It has its own database, `media`, in the same PostgreSQL server as `core-service`, and stores the files in MinIO. To set up and run the whole project, see the [README in the repo root](../../README.md).

1. [Routes](#routes)
2. [Configuration](#configuration)
3. [Scripts](#scripts)
4. [Tests](#tests)
5. [What happens at startup](#what-happens-at-startup)

## Routes

The service answers two kinds of routes:

- The public ones, uploading an image and serving it, are in [openapi.yaml](./openapi.yaml), which `pnpm run bundle` in `packages/openapi/` joins into the contract that the frontend reads. An upload needs an access token that `core-service` issued.
- The internal ones, which the other services call to check whose an image is and to delete one, are in [openapi.internal.yaml](./openapi.internal.yaml). They take no token, because the gateway answers 404 to every path under `/internal/`, so only the services' own network reaches them.

[Image.md](./src/features/image/Image.md) explains how an upload is processed.

## Configuration

The service reads its configuration from environment variables, and its secrets from files, and checks both at startup ([load-config.ts](./src/load-config.ts)). The `environment:` of the `media-service` service in [compose.yaml](../../deployments/docker/compose.yaml) sets the variables, and a comment there explains the optional ones with their defaults. The ones that `core-service` has too mean the same there (see [`core-service`'s readme](../core-service/Readme.md#configuration)). `DB_NAME` is `media`, the service's own database.

The service reads three secrets from `/run/secrets`:

- `db_password` is the database password, the same as `core-service`'s.
- `jwt_public_key` is the public key that checks `core-service`'s access tokens. The service doesn't get the private key, so it can't issue a token.
- `storage_secret_key` is MinIO's password.

## Scripts

The scripts run in the service's container: `docker compose exec media-service pnpm run <script>`, or `docker compose run --rm media-service pnpm run <script>` when the service isn't running.

| Script | What it does |
|---|---|
| `pnpm run dev` | Restarts the service on every change under `src/` and in `packages/service-lib/`, with the debugger on port `9228`. The development container runs this. |
| `pnpm run build` | Deletes `dist/` and compiles. |
| `pnpm run check:cycles` | Fails when modules import each other in a circle. |
| `pnpm run lint` | Fails when a file's declarations are out of order. |
| `pnpm run db:create` | Creates the database `DB_NAME` when the server doesn't have it. PostgreSQL creates only `core-service`'s database by itself, so the `media-migrate` service runs this before the migrations. |
| `pnpm run db:migrate` | Runs the pending migrations. |
| `pnpm run db:rollback` | Undoes the last batch of migrations. |
| `pnpm run db:types` | Regenerates the database types and the constraint catalog from the database. |
| `pnpm run db:update` | `db:migrate`, then `db:types`. |
| `pnpm run db:import-core-images` | Copies into the `media` database the images that `core-service` stored before media-service took the uploads over, so that media-service serves them too. Run it once in an environment created before then, with `CORE_DB_NAME` naming `core-service`'s database: `docker compose run --rm -e CORE_DB_NAME=postgres media-migrate pnpm run db:import-core-images`. Running it again changes nothing. |
| `pnpm test` | Runs the unit and the integration tests. |
| `pnpm run test:unit` / `pnpm run test:int` | Runs only the unit or only the integration tests. |
| `pnpm run test:container` | Runs on the host, not in a container: builds the `media-service-test` image and runs the tests in it, measuring their coverage, through Turborepo, which replays the last passing run's output when nothing that the tests read has changed (see [Tests](../../README.md#tests) in the root readme). |

## Tests

The tests run with Vitest, in a unit and an integration project, as `core-service`'s do. They run in the `media-service-test` service of [compose.dev.yaml](../../deployments/docker/compose.dev.yaml), against the tests' MinIO and Redis, and create the database `media_test` in the test database server first:

```sh
docker compose run --rm media-service-test
```

The tests sign their access tokens with the test private key, which only this container mounts ([test/access-token.ts](./test/access-token.ts)).

## What happens at startup

The service starts in the following order:

1. [config.ts](./src/config.ts) reads the environment variables and the secrets, and checks them. A missing or invalid value stops the service with an error that names it.
2. [start-service.ts](./src/start-service.ts) runs `select 1`, so that a database that can't be reached fails at startup.
3. It stops when a migration is pending.
4. It creates the images' bucket in MinIO when it doesn't exist yet. A MinIO that can't be reached stops it too.
5. It starts the worker that reads its queue of events in Redis, `media-service-events`, and deletes the images of the deleted users ([Image.md](./src/features/image/Image.md#a-deleted-users-images)). A Redis that can't be reached doesn't stop it: the worker connects once Redis is back.
6. The service starts listening on `APP_PORT`.
7. On `SIGINT` / `SIGTERM` it stops accepting requests, closes the worker once its job ends, closes the database connections and exits.
