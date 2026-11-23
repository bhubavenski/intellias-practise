# Entity error mapper

[← Repo layer](./Repo.md)

[entity-error-mapper.ts](./entity-error-mapper.ts) turns a driver error into a `RepoError` that names the entity and what the error is about: `user_name_key` becomes `{ type: 'DUPLICATE_KEY', entity: 'user', key: 'name' }`. For `DUPLICATE_KEY` and `INVALID_REF` that's one of the entity's keys; for `IN_USE` it's the table that still references the row. It's the third stage of [how an error travels](./Repo.md#how-an-error-travels), and the part that keeps constraint names out of the services.

1. [Where it sits](#where-it-sits)
2. [Why it's apart from the helpers](#why-its-apart-from-the-helpers)
3. [Why it needs the constraint catalog](#why-it-needs-the-constraint-catalog)
4. [The three builders](#the-three-builders)
5. [Example](#example)
6. [When `key` is undefined](#when-key-is-undefined)
7. [How the key types are derived](#how-the-key-types-are-derived)
8. [Limitations](#limitations)
9. [Extending it](#extending-it)

## Where it sits

- Each repo has one for its table: `createRepoHelpers(table)` makes it with `createEntityErrorMapper(table)` and gives it to the repo as `errors`.
- `write` calls it for the errors it returns. A repo calls it itself in a `run` handler.
- It isn't exported from [index.ts](./index.ts): services see only the errors it builds, never the mapper.
- It only sees the errors a helper expects. Today those are all unique and foreign key violations ([what counts as expected](./Repo.md#what-counts-as-expected)), which is why all of its builders read the constraint catalog. Deadlocks, timeouts, lost connections and the rest are thrown before they reach it.

## Why it's apart from the helpers

The helpers `write` and `run` decide _whether_ an error is expected, i.e. which `NormalizedDbError` types they return. The mapper decides _what the error says_: which entity, and what it's about. Keeping the two apart means:

- `run` handlers build the same errors as `write` (`errors.toDuplicateKey(...)`), without a second copy of the lookup;
- the mapper is bound to one table (`createEntityErrorMapper('user')`), so `entity` is always right, and it accepts only that table's keys.

## Why it needs the constraint catalog

On a unique or foreign key violation, Postgres reports which constraint or unique index was violated, but not on which column:

| Field of the driver error | Example                               | Usable for the key?                                                   |
| ------------------------- | ------------------------------------- | --------------------------------------------------------------------- |
| `constraint`              | `'user_name_key'`                     | yes: a stable name                                                    |
| `table`                   | `'user'`                              | no: the repo knows its table anyway                                   |
| `column`                  | –                                     | no: Postgres sets it only for NOT NULL violations                     |
| `detail`                  | `'Key (name)=(ivan) already exists.'` | no: it's translated to the server's language, and it holds row values |

So the mapper looks the name up in the constraint catalog, a list of every unique and foreign key that is generated from the database ([Db.md](../../db/Db.md#constraint-catalog)).

Splitting the name instead (`user_name_key` → table `user`, column `name`) would break as soon as a name doesn't follow Postgres's default pattern (a name given in the migration), a table or column contains `_` (is `user_profile_user_id_key` on `user_profile.user_id` or on `user.profile_user_id`?), or Postgres cut a long name at 63 characters.

So the design doesn't depend on how constraints are named. It depends on the catalog being regenerated after every migration, with `pnpm run db:types`.

## The three builders

| Builder          | For             | Driver error                                                   | Catalog entry it looks for                    | Fills                         |
| ---------------- | --------------- | -------------------------------------------------------------- | --------------------------------------------- | ----------------------------- |
| `toDuplicateKey` | INSERT / UPDATE | 23505 unique violation                                         | `kind: 'unique'`, on this table               | `key`: its columns            |
| `toInvalidRef`   | INSERT / UPDATE | 23503 foreign key violation                                    | `kind: 'foreign'`, on this table              | `key`: its columns            |
| `toInUse`        | DELETE          | 23503 foreign key violation, or 23001 for `ON DELETE RESTRICT` | `kind: 'foreign'`, **pointing to** this table | `by`: the table that holds it |

The two foreign key builders read the same Postgres error from opposite sides. Take a `session` table whose `userId` points to `user`:

- An insert into `session` with a missing user violates `session_user_fkey`, which is on `session` itself: its column is the bad reference. `INVALID_REF`, `key: 'userId'`.
- A delete of a user who still has a session violates the same constraint, but it belongs to another table that points here. `IN_USE`, `by: 'session'`.

All three take the driver error (`DatabaseError`) as their first argument, and every error they build keeps it as `cause`, for logs.

## Example

```ts
// in createUserRepo(db), after an insert with a taken name
// error: DatabaseError { code: '23505', constraint: 'user_name_key', ... }
errors.toDuplicateKey(error);
// { type: 'DUPLICATE_KEY', entity: 'user', key: 'name', cause: error }
```

1. `findConstraint('user_name_key')` finds `{ table: 'user', kind: 'unique', columns: ['name'] }` in the catalog.
2. Its kind is `unique` and its table is the mapper's table, so the key is its columns: `'name'`.
3. No `keys` were passed, so `'name'` isn't narrowed further.

## When `key` is undefined

The mapper never throws because it can't name a key. It returns the error with `key` (or `by`) `undefined`, and logs a warning. There are two cases:

| Case                                                            | Cause                                                                                                                                  | Warning                                                                     |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| The constraint isn't in the catalog                             | A migration added or renamed it without `pnpm run db:types` after it, or it's a primary key, which the catalog leaves out.             | `[repo] unique constraint not found in src/db/constraints.ts`               |
| It's in the catalog, but not among the `keys` the caller passed | The method narrowed its keys (`unique: [...]` in `write`, or the list in a `run` handler), and a constraint outside them was violated. | `[repo] unique constraint on 'email', which the repo method doesn't expect` |

Why it doesn't throw: the error is still a correct `DUPLICATE_KEY`, only its detail is missing. The caller still knows that a value is taken, and can find out which: `createUser` in [user.service.ts](../../features/user/user.service.ts) looks the name up. The warning tells the developer that the code and the schema disagree.

## How the key types are derived

The keys come from the same catalog, as types defined in [constraints.ts](../../db/constraints.ts):

```ts
UniqueKeysOf<'user'>; // 'email' | 'name'
ReferenceKeysOf<'user'>; // never: user has no foreign keys
```

The builders use them as the bound and the default of their type parameter:

```ts
toDuplicateKey<K extends UniqueKeysOf<T> = UniqueKeysOf<T>>(error: DatabaseError, keys?: readonly K[]): DuplicateKey<K>
```

- Without `keys`, `K` is every unique key of the table.
- With `keys`, `K` is narrowed to them: `toDuplicateKey(e.error, ['name'])` returns `DuplicateKey<'name'>`. A key that isn't a unique key of the table doesn't compile.

`write` passes the table's keys (or its `unique` / `references` option) to these builders, which is how `userRepo.create` ends up returning `DuplicateKey<'email' | 'name'>`.

`toInUse` isn't derived yet: its `by` can be any table name.

## Limitations

- Only unique and foreign keys are in the catalog, so no other constraint can be named.
- A composite key is its columns joined with `_`, e.g. `'orgId_handle'`.
- `IN_USE.by` isn't narrowed to the tables that actually point to this one.

## Extending it

A new builder is one of up to four steps: the error may also need a `NormalizedDbError` type, a `RepoError` type, and a helper that returns it. See [Adding a new expected error](./Repo.md#adding-a-new-expected-error).

A builder doesn't have to name a key or read the catalog. A NOT NULL violation already carries its column in the driver error's `column`, and a serialization failure has nothing to name: its type is all the caller needs.

## See also

- [Repo.md](./Repo.md): the repo layer, and where the mapper fits in it
- [Db.md](../../db/Db.md#constraint-catalog): how the constraint catalog is generated
- [repo-error.ts](./repo-error.ts): the errors the mapper builds
