# Finder builder

The sandbox holds experiments that the app doesn't build or run. This page is about the finder builder in [single-get-by/finder.ts](single-get-by/finder.ts): what it gives a service, how we arrived at it and why it is built the way it is. [single-get-by](single-get-by/README.md) also holds the variants that led to it, and [finder-lesson](finder-lesson/) holds the same builder rebuilt from scratch to learn the pattern.

## Contents

- [What the finder builder gives](#what-the-finder-builder-gives)
- [How we got there](#how-we-got-there)
  - [The goal](#the-goal)
  - [Five ways to build getUserBy](#five-ways-to-build-getuserby)
  - [What ORMs do](#what-orms-do)
  - [Why a builder](#why-a-builder)
- [Design decisions](#design-decisions)
  - [Choosing the lookup for a query](#choosing-the-lookup-for-a-query)
  - [A builder that never changes](#a-builder-that-never-changes)
  - [Two lookups for the same keys](#two-lookups-for-the-same-keys)
  - [Types that grow along the chain](#types-that-grow-along-the-chain)
- [Limitations](#limitations)
- [Running the checks](#running-the-checks)

## What the finder builder gives

A service often looks one thing up by different filters: a user by id, by name, by email, or by a name and an age together. The usual answer is a method per filter or per mix of filters (`getUserById()`, `getUserByNameAndAge()`…), and the list grows with every new mix. The finder builder replaces that list with one method, `getUserBy(query)`, which takes the filters as an object: `getUserBy({ id: 1 })`, `getUserBy({ name: 'ivan', age: 30 })`.

A finder is put together from lookups, functions that find users by some filters. There are two kinds:

- The generic lookup takes any mix of filters, for example one database query with a condition for each filter it gets. Every mix without a lookup of its own goes to it.
- A specific lookup handles one exact mix of filters, when that mix needs logic of its own. The lookup by email can also answer that the user hides their email, and the lookup by name lower-cases the name before it searches. A specific lookup gets the generic one as its second argument, so it can replace it or build on it.

The service declares the generic lookup and only the mixes that are special, one line each, in [user.service.finder.poc.ts](single-get-by/user.service.finder.poc.ts). With a finder declared this way, TypeScript checks every call:

- A query with no filter, with a key that isn't a filter or with a value of the wrong type doesn't compile: `{}`, `{ nme: 'ivan' }` and `{ age: '30' }` are all rejected.
- A call's result type is the result type of the lookup the query reaches, with that lookup's own errors. `getUserBy({ email })` can return the error `EMAIL_HIDDEN`, and `getUserBy({ id })` can't, so a `switch` over the errors of `getUserBy({ id })` has no case for it.
- A query built while the app runs, for example from a search form, gets the union of every lookup's result, because which lookup it reaches is known only then.
- A specific lookup receives exactly its own filters, all of them required: in the lookup for `['email']`, `email` is a `string`, and reading `name` doesn't compile.
- Two lookups for the same keys, in any order, don't compile, and the error names the keys.
- [`ServiceError<Service>`](../../../packages/service-lib/src/service-error.ts) still collects every error the method can return, because the result type for an unknown query is the union of all results.
- A built finder is a plain function that never changes, so a test fakes it like any other method.

## How we got there

### The goal

We wanted one `getUserBy(query)` that answers for any mix of filters, lets a mix with special logic have it, and keeps the precise types of separate methods. In short, the design had to give freedom to write any lookup, strong help from TypeScript, little code to maintain, and a declarative way to use it, where the service says which mixes are special instead of writing the code that picks a lookup.

### Five ways to build getUserBy

Each variant in [single-get-by](single-get-by/README.md) builds `getUserBy(query)` a different way and starts with what it does well and badly. Each one ran into a problem that the next one solved:

```mermaid
flowchart TD
  union["Union: one signature and a chain of ifs"]
  overloads["Overloads: one signature per filter"]
  facade["Facade: a table of lookups behind one generic signature"]
  registry["Registry: a list of entries, one per mix of filters"]
  builder["Finder builder: a chain of on() calls"]

  union -->|"every call gets every lookup's errors"| overloads
  overloads -->|"no mixes of filters, and ServiceError reads only the last signature"| facade
  facade -->|"still one filter at a time, and casts in the service"| registry
  registry -->|"two entries for the same keys still compile"| builder
```

The last step is the one that shaped the design. In the registry, the entries are elements of one array, and TypeScript checks each element on its own before it puts together the array's type. So no entry can know about the ones before it, and two entries for the same keys can't be told apart. In a chain, each `.on()` is a method of the builder that the previous `.on()` returned, and that builder's type already lists every lookup declared so far. So each call can be checked against all of them.

### What ORMs do

Prisma, Drizzle, Objection and Kysely all take the filters as one object: `findFirst({ where: { name, age } })`, `findOne({ name })`. That solves "one method for any filter", but in all four the return type is the same whatever the filters are, and there is no place to give one mix its own code with its own result and errors. Their design is a template that treats every mix alike. The finder builder keeps their filter object and adds specific lookups with types of their own.

### Why a builder

A builder puts an object together one setting at a time, through methods, and a final call makes the result: `z.string().min(3)` in zod and `db.selectFrom('user').where(…)` in Kysely work this way. When the settings are known at once and don't depend on each other, one object of settings is simpler. The finder needs a builder for three reasons:

- Each lookup is checked against the ones declared before it, as the registry showed.
- The steps come in a fixed order: `defineFinder<Filters>()` returns an object whose only method is `generic()`, so `on()` and `build()` can't be called before the generic lookup exists.
- `build()` ends the chain and returns a plain function that has no `on()`, so nothing can be added to a finder after it is built.

## Design decisions

### Choosing the lookup for a query

When the finder is called, it turns the query's keys into a string that doesn't depend on their order, and looks that string up in a `Map` from keys to specific lookups:

```mermaid
flowchart LR
  query["getUserBy({ age: 30, name: 'ivan' })"] --> key["sorted keys as JSON: [#quot;age#quot;,#quot;name#quot;]"]
  key --> map{"Map has a specific lookup for this key?"}
  map -->|yes| specific["specific lookup(query, generic lookup)"]
  map -->|no| generic["generic lookup(query)"]
```

The string and the `Map` follow four choices, each with its reason:

- The keys are sorted, so that `{ name, age }` and `{ age, name }` reach the same lookup.
- A key repeated in `.on(['name', 'name'], …)` counts once, as the types count it.
- The keys are written as JSON (`'["age","name"]'`) rather than joined with a separator such as `|`. With a separator, a filter called `a|b` and the filters `a` and `b` would give the same string, while JSON puts each key in quotes, so no character inside a key can make two different mixes look alike.
- The lookups live in a `Map`, not in a plain object, because a plain object inherits keys such as `constructor` and `toString`, and a filter with that name would find a function nobody registered.

Speed didn't decide any of this. A search through a list of entries is faster up to about twenty lookups, and the `Map` is faster above that, but both take a few hundred nanoseconds, while the database query behind a lookup takes about a millisecond. The `Map` won because the duplicate check and the choice of lookup are one call each.

### A builder that never changes

Each `.on()` returns a new builder with a copy of the `Map` and adds the lookup only to the copy, so a builder and a built finder never change. A builder that writes into its own `Map` and returns itself breaks as soon as two finders share a start. This illustration shows the problem, which the real code doesn't have:

```ts
const base = createMutableBuilder(generic).on(['email'], byEmail);
const forAdmins = base.on(['name'], byNameForAdmins).build();
const forReaders = base.on(['name'], byNameForReaders).build();
// Both finders read base's one Map, where byNameForReaders replaced byNameForAdmins.
```

Copying on every `.on()` gives three guarantees:

- Finders built from a common start don't affect each other, because each gets its own `Map`.
- A finder doesn't change after `build()`, because nothing writes into the `Map` it reads.
- The types stay true. The type of `base` says which lookups it has, and that is right only if the object behind `base` never changes.

Kysely builds queries the same way, and knex shows the other way: its query builder changes in place and has `.clone()`, and forgetting `.clone()` on a shared query is a common bug. The copies cost little, because they are made once, when the service starts, and hold only keys and references to functions.

### Two lookups for the same keys

A second lookup for the same keys, in any order, fails at compile time. The parameter `keys` of `.on()` has the type `Keys & DuplicateCheck<Keys, Entries>`. When the keys are new, `DuplicateCheck` is `unknown`, which adds nothing. When they already have a lookup, it is the text `` `Keys age, name already have a lookup` ``, an array can't be a string, and TypeScript shows that text in its error on the array itself. An earlier version used an extra parameter for the check, and its error only said that an argument was missing.

`Keys` is the whole tuple, such as `['age', 'name']`, rather than the union `'age' | 'name'`, because only a tuple keeps the order needed to write the keys into the message.

The same check runs when the app runs, with `assert()` in `.on()`, for code that gets past the types: `as any`, JavaScript without types or a test. It catches a programmer's mistake rather than bad input, which is what `assert()` is for.

### Types that grow along the chain

`defineFinder<Filters>()` and `.generic()` are two calls because TypeScript either takes all of a function's type parameters from the angle brackets or works all of them out from the arguments, never some of each. The filters have to be written out, since a lookup like `(query) => …` doesn't say which filters exist, while the generic lookup's result, such as `Promise<Result<User, UserNotFound>>`, should be worked out from the function. tRPC uses the same split: `initTRPC.context<Context>().create()`.

Each `.on()` returns a builder whose type has one more entry in a list called `Entries`, with the lookup's keys and its result type. For the finder in [user.service.finder.poc.ts](single-get-by/user.service.finder.poc.ts), the list grows like this:

| After | New entry's keys | New entry's result |
|---|---|---|
| `.generic(getUserMatching)` | no entry, `Entries` is `[]` | none |
| `.on(['email'], …)` | `'email'` | `Promise<Result<User, UserNotFound \| EmailHidden>>` |
| `.on(['name', 'age'], …)` | `'name' \| 'age'` | `Promise<Result<User, UserNotFound \| ManyUsersMatch>>` |
| `.on(['name'], …)` | `'name'` | `Promise<Result<User, UserNotFound>>`, the generic lookup's result, which it builds on |

The built finder reads that list for every call:

- It accepts `SomeOf<Filters>`, which means at least one filter, so `{}` is rejected. `Partial<Filters>` would let `{}` through.
- It also rejects keys that aren't filters. TypeScript works out the query's type from the query itself, so that type already contains a misspelled key such as `nme`, and "at least one filter" allows extra keys, as any object type does. `OnlyKeysOf` gives every key that isn't a filter the type `never`, which no value fits.
- When the query is written in the call, its keys are known exactly, and the result is that of the entry with the same keys, or of the generic lookup when no entry has them. When the query's type has optional keys, as a query built at runtime does, the result is the union of all of them.
- A query whose type is a union, such as `{ email } | { name, age }`, is handled one member at a time. TypeScript's `keyof` of a union keeps only the keys every member has, so the union as a whole would look like a query with no keys.

## Limitations

The design has four costs, and each is accepted for the reason given:

- The types in `finder.ts` are involved, and a mistake there reaches every finder. The tests in [finder.spec.ts](single-get-by/finder.spec.ts) and the type checks in [user.service.finder.poc.ts](single-get-by/user.service.finder.poc.ts) cover them, and the code is written once for every service.
- The typed side and the untyped code that runs meet in one cast in `defineFinder()`. Typing the code that runs as precisely would repeat the type-level code, and the tests check that the cast's promise holds.
- The check for repeated keys at run time uses `node:assert`, which only Node has. That fits, because finders run in core-service.
- Only the exact mix of keys reaches a specific lookup: `{ name, age, id }` goes to the generic lookup, not to the one for `name` and `age`. This is on purpose, since the specific lookup sees only the filters it declared and would silently ignore `id`.

## Running the checks

From `apps/core-service`, `pnpm exec tsc -p sandbox/tsconfig.json` checks the types of everything in the sandbox, including the lines marked `@ts-expect-error` that must not compile, and `pnpm exec vitest run --root sandbox` runs the tests of `finder.ts`.
