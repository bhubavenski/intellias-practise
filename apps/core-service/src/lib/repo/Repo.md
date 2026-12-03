# Repo layer

[← Readme](../../../Readme.md)

How features read and write their tables, and what happens when a query fails: the failure either becomes an error a service can act on, or it's thrown and answered[^1] with a 500. Either way, no database detail reaches the domain. Its core, the helper `run`, the transactions and the mapping of database errors, is in the shared package `@library-community/service-lib` ([packages/service-lib/src/repo/](../../../../../packages/service-lib/src/repo/)), which every service uses. `src/lib/repo/index.ts` binds it to core-service's database and constraint catalog, from `src/db/` ([Db.md](../../db/Db.md)).

TODO:
[^1]: Answer to what/who?

1. [Why this layer exists](#why-this-layer-exists)
2. [The main rule](#the-main-rule)
   - [What counts as expected](#what-counts-as-expected)
3. [How an error travels](#how-an-error-travels)
4. [Writing a repo](#writing-a-repo)
5. [Optional filters](#optional-filters)
6. [Error handlers](#error-handlers)
7. [Handling the result](#handling-the-result)
8. [Transactions](#transactions)
9. [Adding a new expected error](#adding-a-new-expected-error)
10. [Files](#files)
11. [Logging](#logging)
12. [Limitations](#limitations)

## Why this layer exists

Without it, every service that queries the database would have to:

- wrap its queries in `try / catch`;
- know Postgres error codes, e.g. that `23505` means a duplicate;
- know constraint names, e.g. that `user_name_key` is the unique name of a user; [^2]
- decide each time which failures the client should hear about and which are bugs. [^3]

TODO:
[^2]: better said: know how table definitions looks like

That spreads database details through the business logic, and a renamed constraint breaks a service without the compiler noticing.

The repo layer keeps all of that in one place. A feature's repo is made by a factory, such as `createUserRepo(db)`, runs its queries through `run`, the helper that `createRepoHelpers(table)` gives it, and returns a `Result` whose error is one of the module's own errors: a taken name comes back as `NAME_TAKEN`. Postgres codes and constraint names never leave the repo layer.

TODO:

Corrections: A repository class for a given feature extends ...

Addition: here the repository chooses about which errors are expcted and should be returned and which are nexpected and should be thrown.

---

<This sould go in Patterns explanation> Expected errors means that somewhere up the stack, there is a branching logic for this type of Error.
Everything that is returned is part of the bussiness logic and rules, thats why services only work with Results and not with thrown stuff. Everything that is thrown means that it is not a part of the bussiness logic. <Explain more what a bussiness logic is>

## The main rule

**Expected errors are returned, unexpected ones are thrown.**

|                        | Expected                                                                      | Unexpected                                                                        |
| ---------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| What                   | Something the caller can react to: a taken name, a reference to a missing row | Connection loss, timeouts, deadlocks, bugs                                        |
| How it leaves the repo | `Result.err` with one of the module's errors, e.g. `NAME_TAKEN`               | A thrown `Error`, with the driver error as its `cause`                            |
| Who handles it         | The service or controller, case by case                                       | [global-exception.ts](../../../../../packages/service-lib/src/middleware/global-exception.ts): logs it and answers 500 |

**Why a `Result` for the expected ones** ([neverthrow](https://github.com/supermacro/neverthrow)): the errors become part of the return type. `userRepo.create` returns `Result<User, NameTaken | EmailTaken>`, and the controller doesn't compile until it accepts every error it can get. A thrown error has no type, so nothing would remind the caller to handle it.

TODO:
gradually introduce the userRepo.create() example here and explain deeper which keys you are talking about

**Why throw the unexpected ones:** no caller can do anything better with them than answer 500, so handling them in every call would repeat the same code. One handler at the top does it for every route.

TODO:
this should go in explaining the Result pattern

Neither kind lets database details into the domain. An expected error is translated into one of the module's errors by the repo. An unexpected one is never inspected by domain code: its message names only the query and the kind of failure (`user.create failed [TIMEOUT_ERROR]`), and the driver error stays in `cause`, for the log.

### What counts as expected

Every failure is first classified by `normalizeDbError` in [db-error.ts](../../../../../packages/service-lib/src/repo/db-error.ts). Each repo method then decides, with its [error handlers](#error-handlers), which of these types it returns. The criterion: an error is expected when it's caused by the data, and the caller can react to it in a meaningful way.

| `NormalizedDbError`     | From                                                                       | Today                            | Why                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `DUPLICATE_KEY`         | 23505 unique violation                                                     | returned when the method has a handler for it | Caused by the data. Only the database can check uniqueness reliably: a `SELECT` before the `INSERT` races with other requests. |
| `FOREIGN_KEY_VIOLATION` | 23503 foreign key violation, or 23001 when the key is `ON DELETE RESTRICT` | returned when the method has a handler for it | Caused by the data. Only the database knows whether the referenced row exists at the moment of the write.                      |
| `NOT_NULL_VIOLATION`    | 23502                                                                      | thrown                           | Validation should have caught it before the query, so it means a bug.                                                          |
| `DEADLOCK`              | 40P01                                                                      | thrown                           | Infrastructure.                                                                                                                |
| `TIMEOUT_ERROR`         | 57014                                                                      | thrown                           | Infrastructure.                                                                                                                |
| `CONNECTION_ERROR`      | `ECONNREFUSED`, `ECONNRESET`, `ETIMEDOUT`                                  | thrown                           | Infrastructure.                                                                                                                |
| `QUERY_ERROR`           | any other Postgres code                                                    | thrown                           | Usually a bug, e.g. a malformed query.                                                                                         |
| `UNKNOWN_ERROR`         | anything that isn't a Postgres error                                       | thrown                           | A bug.                                                                                                                         |

So today the expected errors are the two constraint violations. That's a policy, not a limit of the design: any `NormalizedDbError` type can become expected, see [Adding a new expected error](#adding-a-new-expected-error).

## How an error travels

A failed query passes through five stages. Each one drops a database detail that the next one doesn't need.

| Stage               | Built in                                                                   | Knows                                                                                                    | Example                                                                                       |
| ------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Driver error        | `pg`                                                                       | the SQLSTATE code and, depending on the error, the constraint's name and row values in `detail`          | `{ code: '23505', constraint: 'user_name_key', detail: 'Key (name)=(ivan) already exists.' }` |
| `NormalizedDbError` | `normalizeDbError` in [db-error.ts](../../../../../packages/service-lib/src/repo/db-error.ts)                         | what kind of failure it is, for any table                                                                | `{ type: 'DUPLICATE_KEY', error }`                                                            |
| `DbTableError`      | `toDbTableError` in [db-error.ts](../../../../../packages/service-lib/src/repo/db-error.ts), with the constraint catalog | what the failure is about for the repo's table: the column of a violated key, or the table that still references the row | `{ type: 'DUPLICATE_KEY', column: 'name', error }`                                            |
| The module's error  | the repo method's error handler, e.g. `mapCreateErrors()` in [user.repo.ts](../../features/user/user.repo.ts) | what the failure means for the module                                                                    | `{ type: 'NAME_TAKEN' }`                                                                      |
| HTTP response       | the feature's controller                                                   | the status and the error body of the spec                                                                | `409 { code: 'USER_TAKEN', message: 'User with this name or email already exists' }`          |

Between the third and the fourth stage, `run` decides whether the error is expected ([what counts as expected](#what-counts-as-expected)): it returns the error that the method's handler for its type makes, and throws it when the method has no such handler or the handler returns `undefined`. A violated constraint that the catalog doesn't place on or point to the repo's table has no `DbTableError`, and is thrown too.
TODO: should be more clear about how the helper method and its normalizedDbError arg works together

```mermaid
flowchart TD
    SVC["*.service.ts<br/>calls a repo method"]
    REPO["*.repo.ts<br/>passes its query and its error handlers to run"]
    HELPERS["repo-helpers.ts<br/>run"]
    KY["Kysely runs the query<br/>on the db the repo was made with"]
    PG[("Postgres")]
    OK(["Result.ok → service"])
    DBERR["db-error.ts<br/>normalizeDbError: pg code → NormalizedDbError type"]
    TABLE["db-error.ts<br/>toDbTableError: names the column or the referencing table,<br/>using the constraint catalog"]
    Q{"does the method's handler for this type<br/>return one of the module's errors?"}
    ERR(["Result.err with the module's error → service → controller"])
    THROW["throw Error with cause"]
    GLOBAL(["global-exception.ts<br/>logs it, answers 500"])

    SVC --> REPO --> HELPERS --> KY --> PG
    PG -->|success| OK
    PG -->|failure| DBERR --> TABLE --> Q
    TABLE -->|the catalog doesn't place the constraint<br/>on or point it to the table| THROW
    Q -->|yes| ERR
    Q -->|"no handler, or it returns undefined"| THROW --> GLOBAL
```

Why the catalog is needed to name the column is explained in [Db.md](../../db/Db.md#why-it-exists).

## Writing a repo

The user repo, [user.repo.ts](../../features/user/user.repo.ts), is a complete one to start from. What every repo needs:

- The repo is a factory, `createUserRepo(db)`, that takes the database and returns an object with the repo's methods. `db` is the Kysely instance that [create-app.ts](../../create-app.ts) passes, or a transaction (see [Transactions](#transactions)).
- `createRepoHelpers('user')` is the only required part. The table name sets which errors and which columns the repo's error handlers can get, and the call gives the factory the helper `run`.
- Pass the query to `run` as a function: `run` runs it and returns a `Result`. Shape the value for the service with `.map`, as `updateEmail` does.
- Give every `run` its `errorHandlers`, from a `map<Operation>Errors()` function after the factory, such as `mapCreateErrors()`, or `{ errorHandlers: {} }` for a query that returns no errors. See [Error handlers](#error-handlers).
- Nothing about keys is declared. The handlers' `column` is typed from the [constraint catalog](../../db/Db.md#constraint-catalog): `user` has the unique keys `email` and `name`, so a `DUPLICATE_KEY` handler of the user repo gets `column: 'email' | 'name'`.
- Write the repo's methods as methods of the returned object, and its private queries as `function` declarations under the `return`: `run` uses the calling function's name in its error messages, and an arrow function has none. A `run` called inside an arrow function, as in `transaction(db, (trx) => run(…))`, needs a `{ debugLabel }` (see [Logging](#logging)).
- Export the factory. A service types the repo it takes with the factory's `ReturnType`, e.g. `Pick<ReturnType<typeof createUserRepo>, 'findById'>`, so that its tests can pass a fake.

## Optional filters

A query often takes filters that the caller may leave out, such as only the posts of one author or only the comments after a given one. Build their conditions with `filterCondition(filter, conditionFns)` from [filter-condition.ts](../../../../../packages/service-lib/src/repo/filter-condition.ts) in the shared package, and pass the result to `.where(...)`. A query that reassigns itself in a chain of `if`s hides what it selects, and a filter field that one of the `if`s forgets filters nothing, without an error.

`conditionFns` holds one function for each field of the filter, which makes the field's SQL condition from its value. `filterCondition` treats the fields as follows:

- A field that is left out or `undefined` adds no condition.
- `null` and `false` are values, so their fields add a condition: `parentCommentId: null` keeps the comments that don't reply to another comment.
- A function can answer `undefined` to add no condition, as for an empty list of areas.
- A field that has no function is skipped, so the filter can also hold values that aren't conditions, such as `limit`.
- The conditions are joined with `and`, and with none at all the result is `1 = 1`, which keeps every row.

TypeScript asks for a function for every field of the filter's type, the optional ones too, so a new filter field doesn't compile until it has its condition. Leave the fields that aren't conditions out of that type: `findComments` in [comment.repo.ts](../../features/comment/comment.repo.ts) takes them out with destructuring (`{ viewerId, limit, ...filters }`), and `postFilterCondition` in [post.repo.ts](../../features/post/post.repo.ts) takes an `Omit<PostFilter, 'limit'>`.

Conditions that always apply stay plain `.where(...)` calls. When several queries of a repo filter the same rows, their functions live in one private method, as in `postFilterCondition`. An optional `limit` needs no `if` either: `.limit(limit ?? null)` works, since Postgres reads `LIMIT NULL` as no limit.

## Error handlers

`run(operation, { errorHandlers })` returns as `Result.err` only what the handlers return, and throws every other failure. A handler is keyed by the error's type, and gets the error as the repo's table sees it, a `DbTableError`:

| Type                                 | From Postgres                                                                     | The handler also gets                         |
| ------------------------------------ | --------------------------------------------------------------------------------- | --------------------------------------------- |
| `DUPLICATE_KEY`                      | 23505 on a unique key of the table                                                | `column`: the key, e.g. `'name'`              |
| `FOREIGN_KEY_VIOLATION`              | 23503 on a foreign key of the table                                               | `column`: the key, e.g. `'repostOfId'`        |
| `STILL_REFERENCED`                   | 23503 or 23001 on a foreign key of another table, which points to this one        | `referencedBy`: that table, e.g. `'post'`     |
| every other `NormalizedDbError` type | see [what counts as expected](#what-counts-as-expected)                           | nothing                                       |

Every one of them also has `error`, the driver error. It's for logs only: don't branch on it, and never put it in the module's error, since its `detail` holds row values.

The two foreign key types read the same Postgres error from opposite sides. `post.coverImageId` points to `image`:

- An insert into `post` with a missing image violates `post_cover_image_fkey`, a key of `post` itself: the post repo gets `FOREIGN_KEY_VIOLATION` with `column: 'coverImageId'`.
- A delete of an image that a post still shows violates the same key, which the image repo sees from the other side: `STILL_REFERENCED` with `referencedBy: 'post'`.

A foreign key of a table to itself, such as a comment's `parentCommentId`, counts as the first case.

A repo lists a method's handlers in a function after the factory, named after the operation, such as `mapCreateErrors()` in [user.repo.ts](../../features/user/user.repo.ts), which returns them with `satisfies DbErrorHandlers<'user'>`. A handler switches over `column`, with a `case` for each key and a `default` that assigns to `never`, and returns one of the module's error constants from `<module>.errors.ts`. For a key that the method doesn't expect, it returns `undefined`, and `run` throws the error: `updateEmail` changes only the email, so the `name` case of `mapUpdateEmailErrors()` returns `undefined`.

The compiler checks the handlers against the catalog:

- The method's error type is what its handlers return: `updateEmail` can only return `EmailTaken`.
- A handler for an error that the table can't have, such as `DUPLICATE_KEY` on a table without unique keys, doesn't compile.
- A `case` for a key that the table doesn't have doesn't compile, and a new key of the table stops the `switch` from compiling until it has a `case`.

With `{ errorHandlers: {} }`, `run` never returns an error: every failure is thrown. That is right for a SELECT, which changes no data, so none of today's expected errors can happen, and for a DELETE whose row nothing blocks.

A DELETE gets `STILL_REFERENCED` only when the foreign key is `ON DELETE RESTRICT` / `NO ACTION` (the default). With `CASCADE` or `SET NULL` the delete succeeds. `imageRepo.delete` in [image.repo.ts](../../features/image/image.repo.ts) returns `IMAGE_STILL_SHOWN` this way, while an avatar or a post's cover shows the image.

`run` takes an optional `{ debugLabel }` for the message of the errors it throws: `user.create failed [CONNECTION_ERROR]`, or `user.updateEmail failed [DUPLICATE_KEY on name]` when a handler returns `undefined`. It defaults to the name of the calling repo method.

## Handling the result

A service gets the module's errors from the repo, and passes them on or reacts to one of them, as `createPost` in [post.service.ts](../../features/post/post.service.ts) does to `IDEMPOTENCY_KEY_TAKEN`. It never sees a database error.

### Example: POST /register with a taken name

1. [user.repo.ts](../../features/user/user.repo.ts) `create` inserts the user. Its `mapCreateErrors()` turns a `DUPLICATE_KEY` on `name` into `NAME_TAKEN`, and one on `email` into `EMAIL_TAKEN`. Postgres reports only one of the keys a row violates, in an order it doesn't promise, so after `EMAIL_TAKEN` `create` looks the name up: a taken name gives `NAME_TAKEN` whatever the email.
2. [user.service.ts](../../features/user/user.service.ts) `createUser` passes the error on, and [auth.service.ts](../../features/auth/auth.service.ts) `register` passes it up as it is.
3. [auth.controller.ts](../../features/auth/auth.controller.ts) turns it into a response: `sendAuthError` answers `NAME_TAKEN` and `EMAIL_TAKEN` alike, with 409 `USER_TAKEN`, so that the client can't tell which one is taken. The log keeps the reason.

The `switch` over `column` in `mapCreateErrors()` is exhaustive, so a new unique key of `user` stops it from compiling until it has a case.

The controller's `AuthError` is `InvalidBody` plus every error `AuthService` returns ([service-error.ts](../../../../../packages/service-lib/src/service-error.ts)). If the user repo started returning another kind of error, it would reach `AuthError` by itself, and the exhaustive switch in `sendAuthError` would stop compiling until it handles it.

## Transactions

A sketch, replacing a user's session (there's no session repo yet):

```ts
const result = await transaction(db, async (trx) => {
  const sessionRepoInTransaction = createSessionRepo(trx);
  await sessionRepoInTransaction.deleteByUser(user);
  return sessionRepoInTransaction.create(sessionId, user);
});
```

- `transaction(db, work)` starts the transaction on `db` and gives `work` the transaction, `trx`.
- A repo joins the transaction when its factory gets `trx` instead of `db`. The repos made on `db` stay outside it. `create` in [post.repo.ts](../../features/post/post.repo.ts) writes a post's content, its own row and its tags this way.
- The transaction commits when the work returns `ok`, and rolls back when it returns `err` or throws.
- After any failed query Postgres aborts the whole transaction, so an `err` from a repo can't be recovered from inside it: return it and let the transaction end.

## Adding a new expected error

Any failure can become an expected error, not only a constraint violation. For example:

| Failure                                                       | Today                   | Could become                              |
| ------------------------------------------------------------- | ----------------------- | ----------------------------------------- |
| CHECK violation (23514)                                       | a `QUERY_ERROR`, thrown | 400: the value breaks a rule of the table |
| Serialization failure (40001) in a `SERIALIZABLE` transaction | a `QUERY_ERROR`, thrown | a signal to run the transaction again     |
| `TIMEOUT_ERROR` (57014)                                       | thrown                  | 503: try again later                      |

It takes up to three steps, shown here for the CHECK violation:

1. [db-error.ts](../../../../../packages/service-lib/src/repo/db-error.ts): map the code to a new `NormalizedDbError` type, e.g. `case '23514': return { type: 'CHECK_VIOLATION', error: pgError };`. Skip this step when the type already exists, like `TIMEOUT_ERROR`. The new type reaches the error handlers as it is, so a repo method can already handle it.
2. To give the handler the constraint's column, as `DUPLICATE_KEY` does, the catalog has to list CHECK constraints too: add `'c'` to the query and to the `kind` mapping in [constraint-catalog.ts](../../../../../packages/service-lib/src/repo/constraint-catalog.ts), the new kind to `Constraint` in [constraint.ts](../../../../../packages/service-lib/src/repo/constraint.ts), and the type with its `column` to `toDbTableError` and `DbTableError` in [db-error.ts](../../../../../packages/service-lib/src/repo/db-error.ts). A serialization failure or a timeout has nothing to name, so they skip this step.
3. The module: add its error to `<module>.errors.ts`, e.g. `INVALID_RATING`, and return it from a handler of the new type in the repo method's `map<Operation>Errors()`.

## Files

core-service's part of the layer is in `src/lib/repo/`:

| File | What it does |
| --- | --- |
| [index.ts](./index.ts) | core-service's repo layer: `createRepoHelpers(table)` and `DbErrorHandlers`, bound to core-service's database and constraint catalog. Features import these from here only. |

The rest is in the shared package, in `packages/service-lib/src/repo/`:

| File | What it does |
| --- | --- |
| [repo-helpers.ts](../../../../../packages/service-lib/src/repo/repo-helpers.ts) | `createRepoLayer(catalog, options)`: makes `createRepoHelpers(table)`, which gives a repo the helper `run`, for a service's database and constraint catalog. `DbErrorHandlers`: the type of a repo method's error handlers. |
| [transaction.ts](../../../../../packages/service-lib/src/repo/transaction.ts) | `transaction(db, work)`: runs several repo calls in one transaction. It takes the database's type from `db`, so features import it from the package. |
| [db-error.ts](../../../../../packages/service-lib/src/repo/db-error.ts) | `normalizeDbError`: maps Postgres error codes to `NormalizedDbError` types (`DUPLICATE_KEY`, ...). `toDbTableError`: names the column or the referencing table of a violated key for the repo's table, from the constraint catalog. |
| [constraint.ts](../../../../../packages/service-lib/src/repo/constraint.ts) | The types of a constraint catalog: `Constraint`, `RepoTypes`, and the key types `UniqueKeysOf`, `ReferenceKeysOf` and `ReferencingTablesOf`. |
| [filter-condition.ts](../../../../../packages/service-lib/src/repo/filter-condition.ts) | `filterCondition()`: joins with `and` the conditions of the filter fields that are given. See [Optional filters](#optional-filters). |
| [escape-like.ts](../../../../../packages/service-lib/src/repo/escape-like.ts) | `escapeLike()`: escapes LIKE's wildcards, so that a search matches them as themselves. |

From `src/db/` ([Db.md](../../db/Db.md)) it uses `database.ts` (`TableName`), `constraints.ts` (the constraint catalog and `CoreRepoTypes`) and the generated table types. The Kysely instance in `db.ts` reaches the repos through their factories: [create-app.ts](../../create-app.ts) makes every repo on it.

An arrow means "imports". Features reach the repo layer through `index.ts`, except for `transaction()` and `filterCondition()`, which they import from the package.

```mermaid
flowchart TD
    APP["create-app.ts<br/>makes the repos on db"]

    subgraph features["src/features/&lt;feature&gt;/"]
        SVC["*.service.ts, *.controller.ts"]
        REPO["*.repo.ts<br/>createXRepo(db)"]
    end

    subgraph repo["src/lib/repo/"]
        IDX["index.ts<br/>createRepoHelpers, DbErrorHandlers"]
    end

    subgraph lib["packages/service-lib/src/repo/"]
        HELPERS["repo-helpers.ts<br/>createRepoLayer()"]
        TRX["transaction.ts<br/>transaction()"]
        FILTER["filter-condition.ts<br/>filterCondition()"]
        DBERR["db-error.ts<br/>pg code → NormalizedDbError → DbTableError"]
    end

    subgraph db["src/db/"]
        KY["db.ts<br/>Kysely instance"]
        CONS["constraints.ts<br/>constraint catalog"]
        TYPES["database.ts, schema.generated.ts<br/>table types"]
    end

    APP --> KY
    APP -->|createXRepo| REPO
    SVC -->|repo types| REPO
    REPO -->|createRepoHelpers, DbErrorHandlers| IDX
    REPO -->|transaction| TRX
    REPO -->|filterCondition| FILTER
    REPO -->|DB type| TYPES
    IDX -->|createRepoLayer| HELPERS
    IDX -->|constraints, CoreRepoTypes| CONS
    HELPERS --> DBERR
    KY --> TYPES
    CONS --> TYPES
```

## Logging

Set with `LOG_LEVEL` (`debug` | `info` | `warn` | `error`, default `info`) and `SLOW_QUERY_MS` (default `500`).

| Level | When                                                                                                                                                                         |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| warn  | A violated constraint isn't in the catalog, e.g. a migration changed it without `pnpm run db:types` after it. The error is then thrown.                                      |
| warn  | A failed query has no label, because the calling function couldn't be detected, e.g. an arrow function.                                                                      |
| warn  | A query took longer than `SLOW_QUERY_MS`.                                                                                                                                    |
| debug | A transaction rolled back because its work returned `err`.                                                                                                                   |

Thrown errors aren't logged here: the global exception handler logs them, with their cause.

## Limitations

- The keys are only as fresh as the last `pnpm run db:types`. A violated constraint that the catalog doesn't have is thrown (500), with a warning, even when the method has a handler for its type. The integration test of the catalog ([Db.md](../../db/Db.md#why-it-exists)) fails while the committed catalog is stale.
- Primary keys aren't in the catalog, so a duplicate id is always thrown, with the same warning. That's acceptable for ids that the database or the app makes, since a duplicate means a bug.
- NOT NULL and CHECK violations are always thrown: see [Adding a new expected error](#adding-a-new-expected-error).
- A composite key is its columns joined with `_`, e.g. `'orgId_handle'`.

## See also

- [Db.md](../../db/Db.md): the Kysely instance, the generated types, the constraint catalog and the migrations
- [global-exception.ts](../../../../../packages/service-lib/src/middleware/global-exception.ts): what happens to the thrown errors
