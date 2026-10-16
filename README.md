# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

The repo is a monorepo:

| Folder | What it holds |
|---|---|
| `backend/` | The API: Koa, TypeScript, PostgreSQL through Kysely, migrations with knex. For now it has registration and sign-in. Its configuration, scripts and tests are in [backend/Readme.md](backend/Readme.md). |
| `frontend/` | The client: React, TypeScript, Vite. For now it's the starting template. |
| `docker/` | Docker Compose for the whole system: backend, frontend and PostgreSQL. |

1. [Requirements](#requirements)
2. [Running the project](#running-the-project)

## Requirements

- Node.js 22.18 or newer (24 recommended). The npm scripts run `.ts` files directly, which needs Node's built-in type stripping.
- Docker with Compose v2, for running in containers.
- PostgreSQL, only when the database runs on the host instead of in a container.

## Running the project

The backend and the database can each run on the host or in a container. Pick a setup:

| Setup | Backend | Database | When |
|---|---|---|---|
| [Everything in containers](#everything-in-containers) | container | container | The closest to production; nothing to install but Docker. |
| [Backend on the host, database in a container](#backend-on-the-host-database-in-a-container) | host | container | Day-to-day development: fast restarts and the debugger, without installing PostgreSQL. |
| [Everything on the host](#everything-on-the-host) | host | host | When PostgreSQL is already installed. |

The app doesn't run the migrations on startup: run them once the database is up, and after pulling new ones (see [Migrations and generated types](backend/Readme.md#migrations-and-generated-types)).

### Everything in containers

Docker Compose looks for its file through `COMPOSE_FILE`, which a `.env` file in the repo root can set, so that `docker compose` works from the root:

```env
COMPOSE_FILE=docker/docker-compose.yaml
```

Without it, pass the file to every command: `docker compose -f docker/docker-compose.yaml ...`.

1. Create `docker/secrets/db-password.txt` with the database password, and `docker/secrets/jwt-secret.txt` with the JWT secret.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   With `--watch`, Compose copies changed files into the containers and restarts them:
   ```sh
   docker compose up --build --watch
   ```
3. Run the migrations from the host, against the database container (port `5433` on the host). They need `backend/.env.local`, copied from [env.example](backend/env.example) as it is, and `backend/secrets/db_password` with the same password as `db-password.txt`, next to `backend/secrets/jwt_secret`:
   ```sh
   cd backend
   npm install
   npm run db:migrate
   ```

| Service | Address on the host |
|---|---|
| API | http://localhost:3000 |
| Frontend | http://localhost:5173 |
| PostgreSQL | `localhost:5433` (`5432` inside Compose) |

The database keeps its data in the `db-data` volume, so it survives `docker compose down`. `docker compose down -v` deletes it.

PostgreSQL sets the password from `db-password.txt` only when it creates the volume. To change the password later, either change it in the database (`ALTER USER postgres PASSWORD '...'`) and in the file, or delete the volume with `docker compose down -v`, which deletes the data too.

### Backend on the host, database in a container

1. Create `docker/secrets/db-password.txt`, and `backend/secrets/db_password` with the same password. Create `backend/secrets/jwt_secret` too.
2. Start only the database:
   ```sh
   docker compose up db
   ```
3. Copy [env.example](backend/env.example) to `backend/.env.local`. Its values are for this setup: `DB_HOST=localhost`, `DB_PORT=5433`.
4. Install, migrate and start:
   ```sh
   cd backend
   npm install
   npm run db:migrate
   npm run dev
   ```

### Everything on the host

1. Make sure PostgreSQL is running and the database in `DB_NAME` exists.
2. Copy [env.example](backend/env.example) to `backend/.env.local`, and set `DB_PORT` to the port of your PostgreSQL (usually `5432`) and `DB_USERNAME` to its user.
3. Create `backend/secrets/db_password` with that user's password, and `backend/secrets/jwt_secret`.
4. Install, migrate and start, as above.

### Frontend

The frontend runs on its own, with any of the setups above:

```sh
cd frontend
npm install
npm run dev
```
