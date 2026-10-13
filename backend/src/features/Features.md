# Features

[← Readme](../../Readme.md)

`src/features/` groups the code into modules: one folder per part of the app, with its routes, logic, queries, schemas and tests side by side.

## Modules

### [Authentication](./auth/Auth.md)

Registering and signing in: `POST /register` creates a user, and `POST /signin` checks a name and password. Sessions are still in progress: `/signin` doesn't create one yet.

### [User](./user/User.md)

Users and their credentials: it looks a user up by name and saves a new one with its password hashed. It has no routes of its own: auth uses the `UserService` that `createUserService` builds, from [user/index.ts](./user/index.ts).

## Inside a module

```mermaid
flowchart LR
  app[create-app.ts] --> controller --> service --> repo --> db[(PostgreSQL)]
```

The controller handles HTTP, the service holds the logic, and the repo reads and writes a table. A module has only the layers it needs: user has no controller, since it has no routes. Other modules use a module only through its `index.ts`.

## See also

- [Repo.md](../lib/repo/Repo.md): how a module's repo reads and writes its tables
- [Db.md](../db/Db.md): the database, its generated types and the migrations
