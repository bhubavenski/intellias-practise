# Features

[← Readme](../../Readme.md)

`src/features/` groups the code by feature. Each folder holds everything one part of the app needs, from its HTTP routes down to its database queries.

1. [Our features](#our-features)
2. [Why we organize by feature](#why-we-organize-by-feature)
3. [Inside a feature](#inside-a-feature)
4. [Adding a feature](#adding-a-feature)

## Our features

### [Authentication](./auth/Auth.md)

Registering and signing in: `POST /register` creates a user, and `POST /signin` checks a name and password. Sessions are still in progress: `/signin` doesn't create one yet.

### [User](./user/User.md)

Users and their credentials: it looks a user up by name and saves a new one with its password hashed. It has no routes of its own: auth uses the `UserService` that `createUserService` builds, from [user/index.ts](./user/index.ts).

## Why we organize by feature

The other common layout groups the files by layer. Side by side:

```
by layer                     by feature (ours)
controllers/                 features/
  auth.controller.ts           auth/
services/                        auth.controller.ts
  auth.service.ts                auth.service.ts
  user.service.ts                tests/
repos/                         user/
  user.repo.ts                   user.service.ts
                                 user.repo.ts
                                 index.ts
```

- **A change stays in one folder.** A feature's routes, logic, queries, schemas, tests and doc sit next to each other, so a change to one feature rarely touches another.
- **A feature can be removed as a whole.** Removing one means deleting its folder and the few places that import it, e.g. its router in `create-app.ts`. By layer, it would be spread over every layer's folder.
- **Dependencies between features are visible.** A feature that others use exposes its public API in `index.ts`: auth imports `UserService` from `user/index.ts`, so it's clear that auth depends on user, and not the other way around.
- **Shared code isn't a feature.** What every feature uses lives outside `src/features/`: the repo layer, the middleware and the logger in `src/lib/`, the database in `src/db/`.

## Inside a feature

A request goes through three layers, each in its own file:

```
create-app.ts → controller → service → repo → database
```

| File | Example | What it does |
|---|---|---|
| `<feature>.controller.ts` | [auth.controller.ts](./auth/auth.controller.ts) | Defines the routes: validates the body with zod, calls the service, and turns its result into a response. |
| `<feature>.service.ts` | [user.service.ts](./user/user.service.ts) | The business logic, e.g. hashing the password. Returns a `Result`. |
| `<table>.repo.ts` | [user.repo.ts](./user/user.repo.ts) | Reads and writes one table, through `BaseRepo` (see [Repo.md](../lib/repo/Repo.md)). |
| `*.schemas.ts` | [user.schemas.ts](./user/user.schemas.ts) | zod schemas, and the types inferred from them. |
| `index.ts` | [user/index.ts](./user/index.ts) | The public API for other features. |
| `tests/` | [auth/tests/](./auth/tests/) | The feature's tests. |
| `<Feature>.md` | [Auth.md](./auth/Auth.md) | The feature's doc. |

A feature has only the files it needs: user has no controller, since it has no routes.

Controllers and services are created by factories that take what they depend on: `createAuthRouter(authService)`, `createAuthService(userService)`, `createUserService(userRepo)`. [create-app.ts](../create-app.ts) builds the real ones, and a test passes fakes instead, so that nothing reaches the database (see [auth.controller.spec.ts](./auth/tests/auth.controller.spec.ts) and [user.service.spec.ts](./user/tests/user.service.spec.ts)).

## Adding a feature

1. Create `src/features/<feature>/` with the files it needs.
2. If it has routes, register its router in [create-app.ts](../create-app.ts), and add its service to `Deps`.
3. Add it to [Our features](#our-features) with a short description, and write its `<Feature>.md`.

## See also

- [Repo.md](../lib/repo/Repo.md): how a feature's repo reads and writes its tables
- [Db.md](../db/Db.md): the database, its generated types and the migrations
