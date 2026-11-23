# Repo layer

[← Readme](../../../Readme.md)

How features read and write their tables, and what happens when a query fails: the failure either becomes an error a service can act on, or it's thrown and answered[^1] with a 500. Either way, no database detail reaches the domain. It lives in `src/lib/repo/` and builds on `src/db/` ([Db.md](../../db/Db.md)).

TODO:
[^1]: Answer to what/who?

1. [Why this layer exists](#why-this-layer-exists)
2. [The main rule](#the-main-rule)
   - [What counts as expected](#what-counts-as-expected)
3. [How an error travels](#how-an-error-travels)
4. [Writing a repo](#writing-a-repo)
5. [Optional filters](#optional-filters)
6. [Choosing a helper](#choosing-a-helper)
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

The repo layer keeps all of that in one place. A feature's repo is made by a factory, such as `createUserRepo(db)`, runs its queries through the helpers that `createRepoHelpers(table)` gives it, and returns a `Result` whose error says in the domain's words what went wrong: `{ type: 'DUPLICATE_KEY', entity: 'user', key: 'name' }`. Postgres codes and constraint names never leave `src/lib/repo/`.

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
| How it leaves the repo | `Result.err` with a `RepoError`                                               | A thrown `Error`, with the driver error as its `cause`                            |
| Who handles it         | The service or controller, case by case                                       | [global-exception.ts](../middleware/global-exception.ts): logs it and answers 500 |

**Why a `Result` for the expected ones** ([neverthrow](https://github.com/supermacro/neverthrow)): the errors become part of the return type. `userRepo.create` returns `Result<User, DuplicateKey<'email' | 'name'>>`, the service turns each key into an error of its own, and the controller doesn't compile until it accepts every error it can get. A thrown error has no type, so nothing would remind the caller to handle it.

TODO:
gradually introduce the userRepo.create() example here and explain deeper which keys you are talking about

**Why throw the unexpected ones:** no caller can do anything better with them than answer 500, so handling them in every call would repeat the same code. One handler at the top does it for every route.

TODO:
this should go in explaining the Result pattern

Neither kind lets database details into the domain. An expected error is translated into a `RepoError`. An unexpected one is never inspected by domain code: its message names only the query and the kind of failure (`user.create failed [TIMEOUT_ERROR]`), and the driver error stays in `cause`, for the log.

### What counts as expected

Every failure is first classified by `normalizeDbError` in [db-error.ts](./db-error.ts). The helpers then decide which of these types they return. The criterion: an error is expected when it's caused by the data, and the caller can react to it in a meaningful way.

| `NormalizedDbError`     | From                                                                       | Today                            | Why                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `DUPLICATE_KEY`         | 23505 unique violation                                                     | returned by `write`              | Caused by the data. Only the database can check uniqueness reliably: a `SELECT` before the `INSERT` races with other requests. |
| `FOREIGN_KEY_VIOLATION` | 23503 foreign key violation, or 23001 when the key is `ON DELETE RESTRICT` | returned by `write`, and by `run` when it has a handler | Caused by the data. Only the database knows whether the referenced row exists at the moment of the write.                      |
| `NOT_NULL_VIOLATION`    | 23502                                                                      | thrown                           | Validation should have caught it before the query, so it means a bug.                                                          |
| `DEADLOCK`              | 40P01                                                                      | thrown                           | Infrastructure.                                                                                                                |
| `TIMEOUT_ERROR`         | 57014                                                                      | thrown                           | Infrastructure.                                                                                                                |
| `CONNECTION_ERROR`      | `ECONNREFUSED`, `ECONNRESET`, `ETIMEDOUT`                                  | thrown                           | Infrastructure.                                                                                                                |
| `QUERY_ERROR`           | any other Postgres code                                                    | thrown                           | Usually a bug, e.g. a malformed query.                                                                                         |
| `UNKNOWN_ERROR`         | anything that isn't a Postgres error                                       | thrown                           | A bug.                                                                                                                         |

So today the expected errors are the two constraint violations. That's a policy, not a limit of the design: any `NormalizedDbError` type can become expected, see [Adding a new expected error](#adding-a-new-expected-error).

## How an error travels

A failed query passes through four stages. Each one drops a database detail that the next one doesn't need.

| Stage               | Built in                                           | Knows                                                                                             | Example                                                                                       |
| ------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Driver error        | `pg`                                               | the SQLSTATE code and, depending on the error, the constraint's name and row values in `detail`   | `{ code: '23505', constraint: 'user_name_key', detail: 'Key (name)=(ivan) already exists.' }` |
| `NormalizedDbError` | [db-error.ts](./db-error.ts)                       | what kind of failure it is, for any table                                                         | `{ type: 'DUPLICATE_KEY', error }`                                                            |
| `RepoError`         | [entity-error-mapper.ts](./entity-error-mapper.ts) | which entity, and what the error is about: one of its keys, or the table that still references it | `{ type: 'DUPLICATE_KEY', entity: 'user', key: 'name', cause }`                               |
| HTTP response       | the feature's controller                           | the status and the error body of the spec                                                         | `409 { code: 'USER_TAKEN', message: 'User with this name or email already exists' }`          |

Between the second and the third stage, the helper decides whether the error is expected ([what counts as expected](#what-counts-as-expected)): only the `NormalizedDbError` types it has a handler for become a `RepoError`, the rest are thrown.
TODO: should be more clear about how the helper method and its normalizedDbError arg works together

```mermaid
flowchart TD
    SVC["*.service.ts<br/>calls a repo method"]
    REPO["*.repo.ts<br/>passes its query to a helper"]
    HELPERS["repo-helpers.ts<br/>write / run"]
    KY["Kysely runs the query<br/>on the db the repo was made with"]
    PG[("Postgres")]
    OK(["Result.ok → service"])
    DBERR["db-error.ts<br/>normalizeDbError: pg code → NormalizedDbError type"]
    Q{"does the helper<br/>expect this type?"}
    MAPPER["entity-error-mapper.ts<br/>names what the error is about,<br/>using the constraint catalog"]
    RERR["repo-error.ts<br/>DuplicateKey / InvalidRef / InUse"]
    ERR(["Result.err → service → controller"])
    THROW["throw Error with cause"]
    GLOBAL(["global-exception.ts<br/>logs it, answers 500"])

    SVC --> REPO --> HELPERS --> KY --> PG
    PG -->|success| OK
    PG -->|failure| DBERR --> Q
    Q -->|yes| MAPPER --> RERR --> ERR
    Q -->|no| THROW --> GLOBAL
```

How the mapper finds what an error is about is explained in [Entity-Error-Mapper.md](./Entity-Error-Mapper.md).

## Writing a repo

The user repo, [user.repo.ts](../../features/user/user.repo.ts), is a complete one to start from. What every repo needs:

- The repo is a factory, `createUserRepo(db)`, that takes the database and returns an object with the repo's methods. `db` is the Kysely instance that [create-app.ts](../../create-app.ts) passes, or a transaction (see [Transactions](#transactions)).
- `createRepoHelpers('user')` is the only required part. The table name sets the errors' `entity` and which keys they can name, and the call gives the factory the helpers `write` and `run`, and `errors`, which builds the errors in a `run` handler.
- Pass the query to a helper as a function: the helper runs it and returns a `Result`. Shape the value for the service with `.map`, as `create` does.
- Nothing about keys is declared. `write` reads the table's unique and foreign keys from the [constraint catalog](../../db/Db.md#constraint-catalog): `user` has the unique keys `email` and `name`, so `create` can only return `DuplicateKey<'email' | 'name'>`.
- Write the repo's methods as methods of the returned object, and its private queries as `function` declarations under the `return`: the helpers use the calling function's name in their error messages, and an arrow function has none. A helper called inside an arrow function, as in `transaction(db, (trx) => run(…))`, needs a `{ debugLabel }` (see [Logging](#logging)).
- Export the factory. A service types the repo it takes with the factory's `ReturnType`, e.g. `Pick<ReturnType<typeof createUserRepo>, 'findById'>`, so that its tests can pass a fake.

## Optional filters

A query often takes filters that the caller may leave out, such as only the posts of one author or only the comments after a given one. Build their conditions with `filterCondition(filter, conditionFns)` from [filter-condition.ts](./filter-condition.ts), and pass the result to `.where(...)`. A query that reassigns itself in a chain of `if`s hides what it selects, and a filter field that one of the `if`s forgets filters nothing, without an error.

`conditionFns` holds one function for each field of the filter, which makes the field's SQL condition from its value. `filterCondition` treats the fields as follows:

- A field that is left out or `undefined` adds no condition.
- `null` and `false` are values, so their fields add a condition: `parentCommentId: null` keeps the comments that don't reply to another comment.
- A function can answer `undefined` to add no condition, as for an empty list of areas.
- A field that has no function is skipped, so the filter can also hold values that aren't conditions, such as `limit`.
- The conditions are joined with `and`, and with none at all the result is `1 = 1`, which keeps every row.

TypeScript asks for a function for every field of the filter's type, the optional ones too, so a new filter field doesn't compile until it has its condition. Leave the fields that aren't conditions out of that type: `findComments` in [comment.repo.ts](../../features/comment/comment.repo.ts) takes them out with destructuring (`{ viewerId, limit, ...filters }`), and `postFilterCondition` in [post.repo.ts](../../features/post/post.repo.ts) takes an `Omit<PostFilter, 'limit'>`.

Conditions that always apply stay plain `.where(...)` calls. When several queries of a repo filter the same rows, their functions live in one private method, as in `postFilterCondition`. An optional `limit` needs no `if` either: `.limit(limit ?? null)` works, since Postgres reads `LIMIT NULL` as no limit.

## Choosing a helper

| Helper  | For                                          | Returns as `Result.err`                              | Everything else |
| ------- | -------------------------------------------- | ---------------------------------------------------- | --------------- |
| `write` | INSERT / UPDATE                              | `DUPLICATE_KEY` with `key`, `INVALID_REF` with `key` | thrown          |
| `run`   | SELECT, DELETE, and anything else            | only the types you give `handlers` for               | thrown          |

Without `handlers`, `run` never returns an error: every failure is thrown. That is right for a SELECT, which changes no data, so none of today's expected errors can happen, and for a DELETE whose row nothing blocks.

`write` returns only the errors the table can have. A table without unique keys in the catalog has no `DUPLICATE_KEY` in its type, and a duplicate is thrown like any other failure. The same goes for foreign keys and `INVALID_REF`.
TODO: remoev the thrown example here, it is not correct. Or add example like: in case of changed schema, but not updated typing the error will be thrown
Add that the methods can also tell exactly which columns they are targeting and this way narrowing the error even more

When a method can violate only some of the keys, narrow them with `unique` / `references`. They accept only the table's real keys. `updateEmail` in [user.repo.ts](../../features/user/user.repo.ts) changes only the email, so it passes `{ unique: ['email'] }`, and returns `DuplicateKey<'email'>`.

A DELETE can return `IN_USE` only when the foreign key is `ON DELETE RESTRICT` / `NO ACTION` (the default). With `CASCADE` or `SET NULL` the delete succeeds. `imageRepo.delete` in [image.repo.ts](../../features/image/image.repo.ts) is the one that returns it: it gives `run` a `FOREIGN_KEY_VIOLATION` handler that builds the error with `errors.toInUse`.

`run` is for everything `write` doesn't cover: you choose which `NormalizedDbError` types it returns, and build them with `errors`:

```ts
run(() => db.insertInto('user').values(user).execute(), {
  handlers: {
    DUPLICATE_KEY: (e) => errors.toDuplicateKey(e.error, ['name']),
  },
});
```

Every helper takes an optional `{ debugLabel }` for the message of the errors it throws, e.g. `user.create failed [CONNECTION_ERROR]`. It defaults to the name of the calling repo method.

## Handling the result

The errors a service can get back:

| RepoError       | From Postgres            | Means                                 | Extra field                          |
| --------------- | ------------------------ | ------------------------------------- | ------------------------------------ |
| `DUPLICATE_KEY` | 23505 unique violation   | a unique value is taken               | `key`: the unique key, e.g. `'name'` |
| `INVALID_REF`   | 23503 on INSERT / UPDATE | a foreign key points to a missing row | `key`: the foreign key column        |
| `IN_USE`        | 23503 or 23001 on DELETE | another row still references this one | `by`: the referencing table          |

`DUPLICATE_KEY` keeps its Postgres name because it means the same thing everywhere. The foreign key error is renamed because its meaning depends on the operation.

Every error also has `entity` (the table) and `cause` (the driver error). `cause` is for logs only: don't branch on it, and never send it to the client, since its `detail` holds row values.

`key` and `by` can be `undefined`, when the catalog is stale or the constraint isn't one the method expects ([why](./Entity-Error-Mapper.md#when-key-is-undefined)). Always have a fallback for that case.

### Example: POST /register with a taken name

1. [user.repo.ts](../../features/user/user.repo.ts) `create` returns `err({ type: 'DUPLICATE_KEY', entity: 'user', key: 'name', cause })`.
2. [user.service.ts](../../features/user/user.service.ts) `createUser` picks its error by `key`: `{ type: 'NAME_TAKEN' }`. [auth.service.ts](../../features/auth/auth.service.ts) `register` passes it up as it is.
3. [auth.controller.ts](../../features/auth/auth.controller.ts) turns it into a response: `sendAuthError` answers `NAME_TAKEN` and `EMAIL_TAKEN` alike, with 409 `USER_TAKEN`, so that the client can't tell which one is taken. The log keeps the reason.

For `key: 'email'` and for the fallback, `key: undefined`, `createUser` looks the name up before it returns `EMAIL_TAKEN`: Postgres reports only one of the keys a row violates, in an order it doesn't promise, and a taken name has to give `NAME_TAKEN` whatever the email. Its switch over `key` is exhaustive, so a new unique key of `user` stops it from compiling until it has a case.

The controller's `AuthError` is `InvalidBody` plus every error `AuthService` returns ([service-error.ts](../service-error.ts)). If the user service started returning another kind of error, it would reach `AuthError` by itself, and the exhaustive switch in `sendAuthError` would stop compiling until it handles it.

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

It takes up to four files, shown here for the CHECK violation:

1. [db-error.ts](./db-error.ts): map the code to a new `NormalizedDbError` type, e.g. `case '23514': return { type: 'CHECK_VIOLATION', error: pgError };`. Skip this step when the type already exists, like `TIMEOUT_ERROR`.
2. [repo-error.ts](./repo-error.ts): add the error services will see, e.g. `InvalidValue` with the key it's on. Add it to `RepoError`, and export it from [index.ts](./index.ts).
3. [entity-error-mapper.ts](./entity-error-mapper.ts): add a builder, e.g. `toInvalidValue(error)`. It needs the catalog only when it names a constraint's key: a serialization failure or a timeout has nothing to name. To name the key of a CHECK constraint, the catalog has to list them too: add `'c'` to the query and to the `kind` mapping in [generate-constraints.script.ts](../../db/scripts/generate-constraints.script.ts), and the new kind to `Constraint` in [constraints.ts](../../db/constraints.ts).
4. [repo-helpers.ts](./repo-helpers.ts): return it from a helper, i.e. a handler in `write` and a member of `WriteError`.

When only some methods need the new error, skip step 4: those methods use `run`, with a handler for the type that calls the new builder in `errors`.

## Files

| File                                               | Exported from `index.ts` | What it does                                                                                                                                                        |
| -------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [index.ts](./index.ts)                             | –                        | The public API. Features import from here only.                                                                                                                     |
| [repo-helpers.ts](./repo-helpers.ts)               | yes                      | `createRepoHelpers(table)`: the helpers `write` and `run`, and `errors`, that a repo runs its queries with.                                                         |
| [repo-error.ts](./repo-error.ts)                   | types                    | `DuplicateKey`, `InvalidRef`, `InUse`: the errors services see.                                                                                                     |
| [transaction.ts](./transaction.ts)                 | yes                      | `transaction(db, work)`: runs several repo calls in one transaction.                                                                                                |
| [filter-condition.ts](./filter-condition.ts)       | yes                      | `filterCondition()`: joins with `and` the conditions of the filter fields that are given. See [Optional filters](#optional-filters).                                |
| [entity-error-mapper.ts](./entity-error-mapper.ts) | no                       | Builds `RepoError`s, reading what each is about (a key or a referencing table) from the constraint catalog. See [Entity-Error-Mapper.md](./Entity-Error-Mapper.md). |
| [db-error.ts](./db-error.ts)                       | no                       | Maps Postgres error codes to `NormalizedDbError` types (`DUPLICATE_KEY`, ...).                                                                                      |

From `src/db/` ([Db.md](../../db/Db.md)) it uses `database.ts` (`TableName`, `ColumnName`), `constraints.ts` (the constraint catalog) and the generated table types. The Kysely instance in `db.ts` reaches the repos through their factories: [create-app.ts](../../create-app.ts) makes every repo on it.

An arrow means "imports". Features only reach the repo layer through `index.ts`.

```mermaid
flowchart TD
    APP["create-app.ts<br/>makes the repos on db"]

    subgraph features["src/features/&lt;feature&gt;/"]
        SVC["*.service.ts, *.controller.ts"]
        REPO["*.repo.ts<br/>createXRepo(db)"]
    end

    subgraph repo["src/lib/repo/"]
        IDX["index.ts<br/>public API"]
        HELPERS["repo-helpers.ts<br/>createRepoHelpers()"]
        TRX["transaction.ts<br/>transaction()"]
        FILTER["filter-condition.ts<br/>filterCondition()"]
        RERR["repo-error.ts<br/>RepoError types"]
        DBERR["db-error.ts<br/>pg code → NormalizedDbError"]
        MAPPER["entity-error-mapper.ts<br/>NormalizedDbError → RepoError"]
    end

    subgraph db["src/db/"]
        KY["db.ts<br/>Kysely instance"]
        CONS["constraints.ts<br/>constraint catalog"]
        TYPES["database.ts, schema.generated.ts<br/>table types"]
    end

    APP --> KY
    APP -->|createXRepo| REPO
    SVC -->|repo types| REPO
    SVC -->|error types| IDX
    REPO -->|createRepoHelpers, filterCondition, transaction| IDX
    REPO -->|DB type| TYPES
    IDX --> HELPERS
    IDX --> TRX
    IDX --> FILTER
    IDX --> RERR
    HELPERS --> DBERR
    HELPERS --> MAPPER
    HELPERS -->|keysOf| CONS
    MAPPER -->|findConstraint| CONS
    MAPPER --> RERR
    KY --> TYPES
    CONS --> TYPES
```

## Logging

Set with `LOG_LEVEL` (`debug` | `info` | `warn` | `error`, default `info`) and `SLOW_QUERY_MS` (default `500`).

| Level | When                                                                                                                                                                         |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| warn  | A violated constraint isn't in the catalog, e.g. a migration changed it without `pnpm run db:types` after it.                                                                |
| warn  | A violated constraint's key isn't among the keys the method expects: the `unique` / `references` it passed to `write`, or the keys it gave `errors` in a `run` handler.      |
| warn  | A failed query has no label, because the calling function couldn't be detected, e.g. an arrow function.                                                                      |
| warn  | A query took longer than `SLOW_QUERY_MS`.                                                                                                                                    |
| debug | A transaction rolled back because its work returned `err`.                                                                                                                   |

Thrown errors aren't logged here: the global exception handler logs them, with their cause.

## Limitations

- The keys are only as fresh as the last `pnpm run db:types`. If the catalog has none of a table's unique keys, a duplicate is thrown (500) instead of returned. If it misses only some of them, the error comes back with `key: undefined` and a warning.
- Primary keys aren't in the catalog. A duplicate id is thrown when the table has no unique keys, and comes back as `DUPLICATE_KEY` with `key: undefined` when it has some.
- NOT NULL and CHECK violations are always thrown: see [Adding a new expected error](#adding-a-new-expected-error).
- `IN_USE.by` is typed as `string`, not narrowed to the tables that reference this one.
- A composite key is its columns joined with `_`, e.g. `'orgId_handle'`.

## See also

- [Entity-Error-Mapper.md](./Entity-Error-Mapper.md): how a driver error becomes a `RepoError` with its key
- [Db.md](../../db/Db.md): the Kysely instance, the generated types, the constraint catalog and the migrations
- [global-exception.ts](../middleware/global-exception.ts): what happens to the thrown errors
