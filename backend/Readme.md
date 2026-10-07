# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

The repo is a monorepo:

| Folder | What it holds |
|---|---|
| `backend/` | The API: Koa and TypeScript. |
| `frontend/` | The client: React, TypeScript, Vite. For now it's the starting template. |
| `docker/` | Docker Compose for the whole system: backend, frontend and PostgreSQL. |

1. [Requirements](#requirements)
2. [Configuration](#configuration)
3. [Running the project](#running-the-project)
4. [Tests](#tests)
5. [What happens at startup](#what-happens-at-startup)

## Requirements

- Node.js 22.18 or newer (24 recommended). The npm scripts run `.ts` files directly, which needs Node's built-in type stripping.
- Docker with Compose v2, for running in containers.
- PostgreSQL, only when the database runs on the host instead of in a container.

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

## Running the project

The backend and the database can each run on the host or in a container. Pick a setup:

| Setup | Backend | Database | When |
|---|---|---|---|
| [Everything in containers](#everything-in-containers) | container | container | The closest to production; nothing to install but Docker. |
| [Backend on the host, database in a container](#backend-on-the-host-database-in-a-container) | host | container | Day-to-day development: fast restarts and the debugger, without installing PostgreSQL. |
| [Everything on the host](#everything-on-the-host) | host | host | When PostgreSQL is already installed. |

### Everything in containers

Docker Compose looks for its file through `COMPOSE_FILE`, which a `.env` file in the repo root can set, so that `docker compose` works from the root:

```env
COMPOSE_FILE=docker/docker-compose.yaml
```

Without it, pass the file to every command: `docker compose -f docker/docker-compose.yaml ...`.

1. Create `docker/secrets/db-password.txt` with the database password.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   With `--watch`, Compose copies changed files into the containers and restarts them:
   ```sh
   docker compose up --build --watch
   ```

| Service | Address on the host |
|---|---|
| API | http://localhost:3000 |
| Frontend | http://localhost:5173 |
| PostgreSQL | `localhost:5433` (`5432` inside Compose) |

The database keeps its data in the `db-data` volume, so it survives `docker compose down`. `docker compose down -v` deletes it.

PostgreSQL sets the password from `db-password.txt` only when it creates the volume. To change the password later, either change it in the database (`ALTER USER postgres PASSWORD '...'`) and in the file, or delete the volume with `docker compose down -v`, which deletes the data too.

### Backend on the host, database in a container

1. Create `docker/secrets/db-password.txt`, and `backend/secrets/db_password` with the same password.
2. Start only the database:
   ```sh
   docker compose up db
   ```
3. Copy [env.example](./env.example) to `backend/.env.local`. Its values are for this setup: `DB_HOST=localhost`, `DB_PORT=5433`.
4. Install, build once and start:
   ```sh
   cd backend
   npm install
   npm run build
   npm run dev
   ```

### Everything on the host

1. Make sure PostgreSQL is running and the database in `DB_NAME` exists.
2. Copy [env.example](./env.example) to `backend/.env.local`, and set `DB_PORT` to the port of your PostgreSQL (usually `5432`) and `DB_USERNAME` to its user.
3. Create `backend/secrets/db_password` with that user's password.
4. Install, build once and start, as above.

The frontend runs on its own:

```sh
cd frontend
npm install
npm run dev
```

### npm scripts of the backend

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
