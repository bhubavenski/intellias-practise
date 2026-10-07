# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

`backend/` holds the API: Koa and TypeScript.

1. [Requirements](#requirements)
2. [Configuration](#configuration)
3. [Running the backend](#running-the-backend)
4. [Tests](#tests)
5. [What happens at startup](#what-happens-at-startup)

## Requirements

- Node.js 22.18 or newer (24 recommended). The npm scripts run `.ts` files directly, which needs Node's built-in type stripping.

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
| Tests | `backend/test/.env`, loaded by [vitest.config.ts](./vitest.config.ts). |

Env files are ignored by git (`*.env*` in `.gitignore`), so each developer creates their own from `env.example`.

### Secrets directory

The database password is never an environment variable. The backend reads it from a file named `db_password` in the secrets directory:

- **In a container**, Docker mounts the secrets at `/run/secrets`, the default location, so `SECRETS_DIR` isn't set.
- **On the host**, `/run/secrets` doesn't exist, so `SECRETS_DIR` points to a folder of your own that holds a `db_password` file, e.g. `backend/secrets/db_password`. A relative path is resolved from the folder the command runs in, i.e. `backend/`.

The file holds only the password; surrounding whitespace is trimmed. The app stops at startup when the file is missing or empty, or when the path is a directory.

Folders named `secrets/` are ignored by git. Files to create:

| File | Used by |
|---|---|
| `backend/secrets/db_password` | The backend on the host, with `SECRETS_DIR=./secrets` |

## Running the backend

1. Create `backend/secrets/db_password` (see [Secrets directory](#secrets-directory)).
2. Copy [env.example](./env.example) to `backend/.env.local`.
3. Install, build once and start:
   ```sh
   cd backend
   npm install
   npm run build
   npm run dev
   ```

### npm scripts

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
