# catalog-service

The service that keeps the catalog of Library Community, the programming books and the authors that come from Open Library, and the readers' reviews of the books, in Koa and TypeScript. It has its own database, `catalog`, in the same PostgreSQL server as `core-service`. To set up and run the whole project, see the [README in the repo root](../../README.md).

1. [Routes](#routes)
2. [Data that other services own](#data-that-other-services-own)
3. [Configuration](#configuration)
4. [Scripts](#scripts)
5. [Seeds](#seeds)
6. [Tests](#tests)
7. [What happens at startup](#what-happens-at-startup)

## Routes

The public routes, the lists and the pages of the books, the reviews, the recommendations and the search of the authors, are in [openapi.yaml](./openapi.yaml), which `pnpm run bundle` in `packages/openapi/` joins into the contract that the frontend reads. They need an access token that `core-service` issued. The service has no internal routes: `core-service` never calls it.

[Book.md](./src/features/book/Book.md) and [Author.md](./src/features/author/Author.md) explain the catalog itself.

## Data that other services own

`core-service` owns the readers and the tags, and catalog-service keeps a copy of the part of them that it shows or matches:

- **The tags of the books**, in the `tag` table, with `core-service`'s ids, so that a filter by a tag and the recommendations compare the ids that the frontend got from `core-service`. The books' seed asks `core-service` for them ([Seeds](#seeds)). A tag never changes once created, so the copy needs no updates.
- **The readers who wrote a review**, in the `user` table, with their name and avatar, which a review shows. [User.md](./src/features/user/User.md) explains how the copy is made and kept up to date.

The readers' interests aren't copied: the recommendations ask `core-service` for them on every request.

It works the other way too: `core-service` keeps a copy of the books and the authors, which the posts and the profiles point to. The books' and the authors' seeds save every book and author in it, with the catalog's ids.

```mermaid
flowchart LR
    catalog[catalog-service] -->|"GET /internal/users<br/>POST /internal/tags<br/>PUT /internal/books, /internal/authors"| core[core-service]
    core -->|"user.changed, user.deleted<br/>through catalog-service-events"| catalog
```

Only catalog-service calls the other over HTTP; `core-service` tells catalog-service what changed through events, so that the two don't depend on each other's answers.

## Configuration

The service reads its configuration from environment variables, and its secrets from files, and checks both at startup ([load-config.ts](./src/load-config.ts)). The `environment:` of the `catalog-service` service in [compose.yaml](../../deployments/docker/compose.yaml) sets the variables, and a comment there explains the optional ones with their defaults. The ones that `core-service` has too mean the same there (see [`core-service`'s readme](../core-service/Readme.md#configuration)). `DB_NAME` is `catalog`, the service's own database.

The service reads two secrets from `/run/secrets`:

- `db_password` is the database password, the same as `core-service`'s.
- `jwt_public_key` is the public key that checks `core-service`'s access tokens. The service doesn't get the private key, so it can't issue a token.

## Scripts

The scripts run in the service's container: `docker compose exec catalog-service pnpm run <script>`, or `docker compose run --rm catalog-service pnpm run <script>` when the service isn't running.

| Script | What it does |
|---|---|
| `pnpm run dev` | Restarts the service on every change under `src/` and in `packages/service-lib/`, with the debugger on port `9229`. The development container runs this. |
| `pnpm run build` | Deletes `dist/` and compiles. |
| `pnpm run check:cycles` | Fails when modules import each other in a circle. |
| `pnpm run lint` | Fails when a file's declarations are out of order. |
| `pnpm run api:generate` | Regenerates the types of `core-service`'s internal routes from [apps/core-service/openapi.internal.yaml](../core-service/openapi.internal.yaml), which `core-service` client uses. |
| `pnpm run db:create` | Creates the database `DB_NAME` when the server doesn't have it. PostgreSQL creates only `core-service`'s database by itself, so the `catalog-migrate` service runs this before the migrations. |
| `pnpm run db:migrate` | Runs the pending migrations. |
| `pnpm run db:rollback` | Undoes the last batch of migrations. |
| `pnpm run db:types` | Regenerates the database types and the constraint catalog from the database. |
| `pnpm run db:update` | `db:migrate`, then `db:types`. |
| `pnpm run db:seed` | Loads the books and the authors from the files of Open Library, which needs `core-service` running ([Seeds](#seeds)). It can run again. |
| `pnpm run db:seed:demo` | Adds the reviews of `core-service`'s demo readers, after `core-service`'s demo seeds. It can run again. |
| `pnpm run db:fetch-authors` / `pnpm run db:fetch-books` | Rewrites the authors' or the books' seed file from Open Library. |
| `pnpm run db:import-core-catalog` | Copies into the `catalog` database the catalog that `core-service` kept before catalog-service took it over, with `CORE_DB_NAME` naming `core-service`'s database. `catalog-migrate` runs it on every start; it copies nothing once `core-service`'s migrations have dropped its reviews, and nothing twice. |
| `pnpm test` | Runs the unit and the integration tests. |
| `pnpm run test:unit` / `pnpm run test:int` | Runs only the unit or only the integration tests. |
| `pnpm run test:container` | Runs on the host, not in a container: builds the `catalog-service-test` image and runs the tests in it, measuring their coverage, through Turborepo, which replays the last passing run's output when nothing that the tests read has changed (see [Tests](../../README.md#tests) in the root readme). |

## Seeds

The seeds load the data that the app needs, from the committed files of Open Library in [src/db/generated/](./src/db/generated/), which the `db:fetch-*` scripts write. Each seed adds the rows whose key is new and updates the others, so it can run again:

- [authors.ts](./src/db/seeds/authors.ts) loads the authors, and saves each batch in `core-service`'s copy.
- [books.ts](./src/db/seeds/books.ts) asks `core-service` for the tags of the books' topics, which `core-service` finds or creates, and copies them. Then it loads the books with their tags, and saves each batch in `core-service`'s copy.

The demo seed [reviews.ts](./src/db/demo-seeds/reviews.ts) asks `core-service` for the demo readers, whom `core-service`'s demo seeds create, copies them, and writes their reviews: the written ones of [demo-data/reviews.ts](./src/db/demo-data/reviews.ts), and scores for the books of their interests.

In Compose, the `catalog-seed` service runs the seeds once `core-service` answers, and the `catalog-demo-seed` service of the demo mode runs the demo seed after `core-service`'s demo seeds.

## Tests

The tests run with Vitest, in a unit and an integration project, as `core-service`'s do. They run in the `catalog-service-test` service of [compose.dev.yaml](../../deployments/docker/compose.dev.yaml), against the tests' Redis, and create the database `catalog_test` in the test database server first:

```sh
docker compose run --rm catalog-service-test
```

The tests sign their access tokens with the test private key, which only this container mounts ([test/access-token.ts](./test/access-token.ts)). In place of `core-service`, they use a fake client that keeps users and tags in memory ([test/fake-core-service-client.ts](./test/fake-core-service-client.ts)); the client's own tests run against a fake HTTP server.

## What happens at startup

The service starts in the following order:

1. [config.ts](./src/config.ts) reads the environment variables and the secrets, and checks them. A missing or invalid value stops the service with an error that names it.
2. [start-service.ts](./src/start-service.ts) runs `select 1`, so that a database that can't be reached fails at startup.
3. It stops when a migration is pending.
4. It starts the worker that reads its queue of events in Redis, `catalog-service-events`, and keeps the copy of the readers ([User.md](./src/features/user/User.md)). A Redis that can't be reached doesn't stop it: the worker connects once Redis is back.
5. The service starts listening on `APP_PORT`.
6. On `SIGINT` / `SIGTERM` it stops accepting requests, closes the worker once its job ends, closes the database connections and exits.
