# Backend

The API of Library Community, in Koa and TypeScript. To set up and run the whole project, see the [README in the repo root](../README.md).

1. [Configuration](#configuration)
2. [npm scripts](#npm-scripts)
3. [Tests](#tests)
4. [What happens at startup](#what-happens-at-startup)

## Configuration

The backend reads its configuration from environment variables, except the database password, which it reads from a file in a secrets directory. Both are checked at startup (see [config.ts](./src/config.ts)): a missing or invalid value stops the app with an error that names it.

### Environment variables

[env.example](./env.example) lists every variable, with what it sets and its default. To run the backend on the host, copy it and fill in the values:

```sh
cd backend
cp env.example .env.local
```

Where the values come from depends on how the backend runs:

| Running | Source |
|---|---|
| On the host | `backend/.env.local`. Every npm script that starts the app or touches the database loads it with `node --env-file-if-exists=.env.local`. A variable already set in the shell wins over the file. |
| In a container | The `environment:` section of the `backend` service in [docker-compose.yaml](../docker/docker-compose.yaml). `.env.local` isn't copied into the image. |
| Tests | `backend/test/.env`, loaded by [vitest.config.ts](./vitest.config.ts). |

Env files are ignored by git (`*.env*` in `.gitignore`), so each developer creates their own from `env.example`.

### Secrets directory

The database password is never an environment variable. The backend reads it from a file named `db_password` in the secrets directory:

- **In a container**, Docker Compose mounts the secret at `/run/secrets/db_password`, the default location, so `SECRETS_DIR` isn't set. Compose takes the value from `docker/secrets/db-password.txt`, and gives the same secret to PostgreSQL as its password.
- **On the host**, `/run/secrets` doesn't exist, so `SECRETS_DIR` points to a folder of your own that holds a `db_password` file, e.g. `backend/secrets/db_password`. A relative path is resolved from the folder the command runs in, i.e. `backend/`.

The file holds only the password; surrounding whitespace is trimmed. The app stops at startup when the file is missing or empty, or when the path is a directory. Docker creates an empty directory there when the `file:` path in `docker-compose.yaml` doesn't exist; that path is relative to the `docker/` folder.

Folders named `secrets/` are ignored by git. Files to create:

| File | Used by |
|---|---|
| `docker/secrets/db-password.txt` | Docker Compose: PostgreSQL and the backend container |
| `backend/secrets/db_password` | The backend on the host, with `SECRETS_DIR=./secrets` |

## npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Compiles in watch mode and restarts the app on every change. Run `npm run build` once before, so that `dist/` exists. |
| `npm run start` | Builds and starts the app once. The container runs this. |
| `npm run start:debug` | Like `start`, with the debugger on port `9227`. |
| `npm run build` | Deletes `dist/` and compiles. |
| `npm test` / `npm run test:unit` | Runs the unit tests. |

## Tests

The tests run with Vitest. Unit tests are named `*.spec.ts` and kept in a `tests/` folder next to the code they test. They don't need a database.

```sh
cd backend
npm test
```

## What happens at startup

1. [config.ts](./src/config.ts) reads the environment variables and the `db_password` secret, and checks them. A missing or invalid value stops the app with an error that names it.
2. The API starts listening on `APP_PORT`. If the port is taken, it says so and exits.
3. On `SIGINT` / `SIGTERM` it stops accepting requests and exits.
