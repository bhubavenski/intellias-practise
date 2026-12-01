# Database

[← Readme](../../Readme.md)

`src/db/` holds the connection to Postgres, the types generated from the database, the constraint catalog, the migrations and the seeds. The [repo layer](../lib/repo/Repo.md) builds on it.

1. [Files](#files)
2. [The database is the source of truth](#the-database-is-the-source-of-truth)
3. [Constraint catalog](#constraint-catalog)
4. [Migrations](#migrations)
5. [Seeds](#seeds)
6. [After changing the schema](#after-changing-the-schema)

## Files

| File | Generated | What it does |
|---|---|---|
| [db.ts](./db.ts) | no | `db`: the Kysely instance, typed with `DB`. It connects on the first query, not on import, and logs every query at the debug level. |
| [database.ts](./database.ts) | no | `TableName`, read from `DB`. |
| [generated/](./generated/) | yes | Everything the generators write; each file ends in `.generated`. Don't edit them. |
| [generated/schema.generated.ts](./generated/schema.generated.ts) | by kysely-codegen | `DB`: every table and the types of its columns. |
| [generated/constraints.generated.ts](./generated/constraints.generated.ts) | by [generate-constraints.script.ts](./scripts/generate-constraints.script.ts) | Every unique and foreign key, by name. |
| [generated/open-library-authors.generated.json](./generated/open-library-authors.generated.json), [generated/open-library-books.generated.json](./generated/open-library-books.generated.json) | by [fetch-open-library-authors.script.ts](./scripts/fetch-open-library-authors.script.ts) and [fetch-open-library-books.script.ts](./scripts/fetch-open-library-books.script.ts) | The authors and the books that the seeds load. |
| [scripts/](./scripts/) | no | The generators and what they need: the three `*.script.ts` files, the code that picks authors and books out of Open Library's answers, and the list of books to leave out. |
| [constraint-catalog.ts](./constraint-catalog.ts) | no | The query that reads the unique and foreign keys from the database, and the code that writes them as the catalog. The generator and a test share them. |
| [constraints.ts](./constraints.ts) | no | `constraints`: the catalog, checked against `DB`. `BackendRepoTypes`: the database and the catalog, which type the repo layer. |
| [migrations/](./migrations/) | no | The schema, one knex migration per change. |
| [seeds/](./seeds/) | no | The data that the app needs in the tables, one seed per table. The authors and the books come from the generated JSON files. |
| [demo-seeds/](./demo-seeds/), [demo-data/](./demo-data/) | no | Made-up readers, posts and conversations for working locally; the data is apart from the seeds, since the seed runner runs every file of a seeds directory. |

`db.ts`, knex, the seed runner and both generators take the connection settings from [config.ts](../config.ts): `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME` and the `db_password` secret.

## The database is the source of truth

The schema is written once, in the migrations. Everything TypeScript knows about it is generated from the migrated database, never written by hand:

```mermaid
flowchart LR
    MIG["migrations/*.ts"] -->|pnpm run db:migrate| PG[("Postgres")]
    PG -->|kysely-codegen| SCHEMA["generated/schema.generated.ts<br/>tables and columns"]
    PG -->|scripts/generate-constraints.script.ts| CONS["generated/constraints.generated.ts<br/>unique and foreign keys"]
    SCHEMA --> TYPES["database.ts, db.ts"]
    CONS --> CTS["constraints.ts"]
```

`pnpm run db:types` runs both generators, and `pnpm run db:update` runs the migrations first. Both generators read the `public` schema and skip knex's own tables (`knex_migrations`, `knex_migrations_lock`).

The generated files are committed. Don't edit them: the next run overwrites them.

## Constraint catalog

[generated/constraints.generated.ts](./generated/constraints.generated.ts) lists every unique and foreign key of the database, keyed by its name in Postgres:

```ts
export const constraints = {
  user_name_key: { table: 'user', kind: 'unique', columns: ['name'] },
} as const;
```

A foreign key also has `references`: the table it points to.

Besides the constraints, it lists the unique indexes that no constraint owns, such as one on `lower(email)`, which makes emails unique in any case. Their columns are the ones the index uses, also inside an expression: `['email']`. Postgres reports a violated index by its name, as it does a constraint.

### Why it exists

When a write violates a unique or foreign key, Postgres reports the name of the violated constraint, but not the column it's on. The name is either built by Postgres from the table and the columns (`user_name_key`), or given explicitly in the migration. The catalog turns it back into the table and the columns, so the repo layer can tell a repo `{ type: 'DUPLICATE_KEY', column: 'name' }` instead of a bare "something is taken", and the user repo returns `NAME_TAKEN`.

The driver error has no other field that names the column reliably:

| Field of the driver error | Example                               | Usable for the column?                                                |
| ------------------------- | ------------------------------------- | --------------------------------------------------------------------- |
| `constraint`              | `'user_name_key'`                     | yes: a stable name                                                    |
| `table`                   | `'user'`                              | no: the repo knows its table anyway                                   |
| `column`                  | –                                     | no: Postgres sets it only for NOT NULL violations                     |
| `detail`                  | `'Key (name)=(ivan) already exists.'` | no: it's translated to the server's language, and it holds row values |

Splitting the name instead (`user_name_key` → table `user`, column `name`) would break as soon as a name doesn't follow Postgres's default pattern (a name given in the migration), a table or column contains `_` (is `user_profile_user_id_key` on `user_profile.user_id` or on `user.profile_user_id`?), or Postgres cut a long name at 63 characters. So the design doesn't depend on how constraints are named, only on the catalog being regenerated after every migration, with `pnpm run db:types`.

Generating the catalog, instead of keeping a hand-written map, keeps it in step with the migrations. In addition, `satisfies` in `constraints.ts` checks every table and column in it against `DB`, and the integration test [constraint-catalog.int.spec.ts](./tests/constraint-catalog.int.spec.ts) fails when the committed catalog differs from the one the migrated test database gives.

### What reads it

The repo layer gets the catalog from [lib/repo/index.ts](../lib/repo/index.ts), which passes `constraints` to `createRepoLayer` of the shared package. The package reads it as follows:

| What reads it | In | For |
|---|---|---|
| `toDbTableError` | [db-error.ts](../../../../packages/service-lib/src/repo/db-error.ts) | the constraint a driver error names |
| `UniqueKeysOf<Types, T>`, `ReferenceKeysOf<Types, T>` | [constraint.ts](../../../../packages/service-lib/src/repo/constraint.ts) | the `column` that a repo's error handlers can get, as a type: `UniqueKeysOf<BackendRepoTypes, 'user'>` is `'email' \| 'name'` |
| `ReferencingTablesOf<Types, T>` | [constraint.ts](../../../../packages/service-lib/src/repo/constraint.ts) | the tables whose foreign keys point to `T`, which `STILL_REFERENCED` names: `ReferencingTablesOf<BackendRepoTypes, 'image'>` is `'post' \| 'user'` |

A key is the constraint's column, or for a composite constraint its columns joined with `_` (`'orgId_handle'`).

### What isn't in it

Primary keys (a duplicate id isn't an expected error), CHECK and NOT NULL constraints, and partial unique indexes (with a `WHERE`), whose columns would include those of the condition. Violations of these can't be named by key: see the repo layer's [limitations](../lib/repo/Repo.md#limitations).

## Migrations

The schema lives in [migrations/](./migrations/), one TS file per change, each exporting `up` and `down`. Knex runs them in the order of their file names, which start with a timestamp, and records the applied ones in the `knex_migrations` table. [knexfile.ts](../../knexfile.ts) points it at this folder.

| Command | What it does |
|---|---|
| `pnpm run db:update` | Runs the pending migrations, then regenerates both generated files. |
| `pnpm run db:migrate` | Runs the pending migrations only. |
| `pnpm run db:types` | Regenerates both generated files only. |
| `pnpm run db:rollback` | Undoes the last batch of migrations. |
| `pnpm exec knex migrate:make <name> -x ts` | Creates a new, empty migration. |

The commands run in the backend container, whose environment has the connection settings, e.g. `docker compose exec backend pnpm run db:update`.

The app doesn't run the migrations on startup. In development the `migrate` service of [compose.dev.yaml](../../../../deployments/docker/compose.dev.yaml) runs them before the app starts; in production, run them before starting it. It checks that none is pending, and when one is, it logs its name and stops. A migration that the database has run but the folder doesn't have, e.g. after switching to an older branch, doesn't stop it.

Knex knows an applied migration by its file name, and stops with "The migration directory is corrupt" when a name in `knex_migrations` has no file. Rename a migration that has run only together with its row in `knex_migrations`.

A table that joins two tables many to many is named after them, with the suffix `_xref`: `user_tag_xref` joins users to tags. A child table with data of its own, such as `user_social_link`, isn't a mapping table, and takes no suffix.

## Seeds

There are two kinds of seeds:

- [seeds/](./seeds/) holds the data that the app needs in its tables, such as the catalogs of authors and books and the tags offered before users add their own. It runs in every environment, production too, after the migrations. A seed can run any number of times: [authors.ts](./seeds/authors.ts) and [books.ts](./seeds/books.ts) add the rows whose Open Library key is new and update the others, books.ts also replacing a book's tags with the file's, and [tags.ts](./seeds/tags.ts) adds only the names that aren't a tag yet. Nothing deletes a row that a seed no longer has.
- [demo-seeds/](./demo-seeds/) makes up readers with profiles who follow each other, posts with covers, reposts, comments, likes and book reviews, so that the app has something to show. The readers sign in with the `DEMO_PASSWORD` of [readers.ts](./demo-data/readers.ts). Each run replaces the demo readers' profiles, without an avatar or a cover, their posts, comments, likes and reviews, and deletes the images they uploaded. It keeps their accounts, so their ids and sessions survive it. The demo seeds need the seeds above, for the tags, the followed authors and the books, and MinIO, for the covers. They run in production too, so anyone who knows `DEMO_PASSWORD` can sign in there as a demo reader. The covers are photos from Unsplash, in [demo-data/covers/](./demo-data/covers/), whose license lets the project show and change them for free, without naming the photographers.

[run-seeds.script.ts](./scripts/run-seeds.script.ts) runs the files of a seeds folder in the order of their names, each one exporting `seed(db)` that gets a Kysely instance. Knex is for the migrations only. Node runs the seeds as TypeScript without compiling them, so a seed can't import the app's modules that need compiling, such as the repos. [seed-files.spec.ts](./tests/seed-files.spec.ts) loads every seed the same way, since Vitest compiles every file and doesn't show the error.

| Command | What it does |
|---|---|
| `pnpm run db:seed` | Runs the seeds. |
| `pnpm run db:seed:demo` | Runs the demo seeds. |
| `pnpm run db:fetch-authors` | Rewrites the authors' file from Open Library. [Author.md](../features/author/Author.md#where-the-authors-come-from) says which authors it takes. |
| `pnpm run db:fetch-books` | Rewrites the books' file from Open Library. [Book.md](../features/book/Book.md#where-the-books-come-from) says which books it takes. |

Apart from the seeds' own tests, the integration tests don't run the seeds: a test adds the rows it needs.

## After changing the schema

1. Write the migration and run `pnpm run db:update`.
2. Commit the migration together with the regenerated files.
3. Run `pnpm exec tsc --noEmit`. Code that uses something the migration removed stops compiling, e.g. a query on a dropped column, or a `case` in a repo's error handler for a key that no longer exists. A new unique or foreign key stops every error handler that switches over that kind of key of its table from compiling, until the handler has a `case` for the new key.

## See also

- [Repo.md](../lib/repo/Repo.md): the repo layer, which builds on this folder
- [Knex migrations](https://knexjs.org/guide/migrations.html) and [kysely-codegen](https://github.com/RobinBlomberg/kysely-codegen)
