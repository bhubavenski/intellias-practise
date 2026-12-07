# Library Community

Library Community is a social network for people who read to learn: they share opinions on books, write their own notes and interpretations, and discuss them with others, online and at meetups. It's aimed at professional and study literature, e.g. software engineering or law.

The repo is a monorepo: a pnpm workspace, with one lockfile in the root for every package. The apps are in `apps/`, and what they share is in `packages/`.

| Folder | What it holds |
|---|---|
| `apps/core-service/` | The API: Koa, TypeScript, PostgreSQL through Kysely, migrations with knex. Its configuration, scripts and tests are in [apps/core-service/Readme.md](apps/core-service/Readme.md). |
| `apps/frontend/` | The client: React Router in framework mode (server-side rendering), TypeScript, Tailwind. |
| `apps/media-service/` | The service that uploads, processes and serves the images, with a database of its own. See [apps/media-service/Readme.md](apps/media-service/Readme.md). |
| `apps/catalog-service/` | The service that keeps the catalog of books and authors from Open Library and the readers' reviews of the books, with a database of its own. See [apps/catalog-service/Readme.md](apps/catalog-service/Readme.md). |
| `packages/openapi/` | [openapi.yaml](packages/openapi/openapi.yaml): the API's contract, in OpenAPI 3.1, joined from the services' contracts. The frontend's SDK is generated from it. See [The API contract](#the-api-contract). |
| `packages/service-lib/` | The code that every backend service needs: the logger and the request logging, the error handler, the repo layer, the check of the access token, the object storage and reading the secrets. In development the services run it from its `.ts` files, and the production images run its compiled files. |
| `apps/docs/` | The documentation site, in Docusaurus, in Bulgarian and English. |
| `deployments/docker/` | Docker Compose for the whole system: the gateway, core-service, media-service, catalog-service, the frontend, PostgreSQL, MinIO and Redis. |
| `deployments/gateway/` | The gateway's nginx template, which Compose and Kubernetes share. |
| `deployments/kube/` | The Kubernetes manifests and the kind cluster's config: see [Kubernetes](#kubernetes). |
| `deployments/webhost/` | The VM that hosts the public site in that cluster: see [Deployment](#deployment) and [its readme](deployments/webhost/README.md). |

1. [Requirements](#requirements)
2. [Running the project](#running-the-project)

## Requirements

The project needs the following on your machine:

- Docker with Compose v2. The app, its tests and its commands run in containers, so neither Node.js nor PostgreSQL is needed on the host.
- For [Kubernetes](#kubernetes) only, kind and kubectl.
- Node.js 24 and pnpm 12, for your editor and for [the checks](#checks): the editor's type checking and autocomplete read `node_modules`, so run `pnpm install` in the repo root on the host as well. It installs the packages of every folder. The containers keep their own `node_modules`, built for Linux, and never use these.

## Running the project

The project runs in Docker Compose, from [compose.yaml](deployments/docker/compose.yaml) with the services of every environment and [compose.dev.yaml](deployments/docker/compose.dev.yaml) or [compose.prod.yaml](deployments/docker/compose.prod.yaml) with what an environment adds, and [compose.demo.yaml](deployments/docker/compose.demo.yaml) can go on top of either (see [Demo](#demo)). [Docker setup](apps/docs/i18n/en/docusaurus-plugin-content-docs/current/04-advanced-guides/docker.mdx) explains how the services, the images and the code mounted from the host work, why, and when each mode is useful.

### Development

Compose finds its files through `COMPOSE_FILE`. Set it in a `.env` file in the repo root, so that `docker compose` works from the root with the development files:

```env
COMPOSE_FILE=deployments/docker/compose.yaml:deployments/docker/compose.dev.yaml
```

The commands below assume it. To start the project for the first time:

1. Create the secrets in `deployments/docker/secrets/`, which git ignores: `db-password.txt` with the database password and `storage-secret-key.txt` with MinIO's password, e.g. each with the output of `openssl rand -hex 32`, and the RSA key pair that signs and checks the tokens, with `openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out deployments/docker/secrets/jwt-private-key.pem` and then `openssl pkey -in deployments/docker/secrets/jwt-private-key.pem -pubout -out deployments/docker/secrets/jwt-public-key.pem`. The first build compiles MinIO from source, which takes a minute.
2. Start everything:
   ```sh
   docker compose up --build
   ```
   Before the services start, one-off services prepare their databases, on every start, so that a migration that came with a `git pull` is applied too:
   1. `migrate`, `media-migrate` and `catalog-migrate` create core-service's, media-service's and catalog-service's databases when the server doesn't have them and run their migrations. `migrate` also loads core-service's seeds (see [Seeds](apps/core-service/src/db/Db.md#seeds)).
   2. Once core-service answers, `catalog-seed` loads the books and the authors into catalog-service, and saves them in core-service's copies (see [Seeds](apps/catalog-service/Readme.md#seeds)).

The app is on http://localhost:3000, where the gateway serves the frontend and, under `/api`, the API. [Configuration](apps/docs/i18n/en/docusaurus-plugin-content-docs/current/02-getting-started/configuration.mdx) lists the other ports, the variables and the secrets.

When you save a file, core-service compiles it and restarts, and Vite updates the page in the browser. A command that writes files, such as `pnpm run db:types` or `pnpm run api:generate`, runs in its container and writes them into the repo:

```sh
docker compose exec core-service pnpm run db:update
docker compose exec frontend pnpm run api:generate
```

### Tests

The tests run in containers of the `test` profile, which `docker compose up` doesn't start:

| Command | What it runs |
|---|---|
| `docker compose run --rm core-service-test` | core-service's unit and integration tests and their coverage, against a test database and a Redis of their own (see [Tests](apps/core-service/Readme.md#tests)). |
| `docker compose run --rm media-service-test` | media-service's unit and integration tests and their coverage, against a database of their own in the same test database server, and a MinIO and a Redis of their own (see [Tests](apps/media-service/Readme.md#tests)). |
| `docker compose run --rm catalog-service-test` | catalog-service's unit and integration tests and their coverage, against a database of their own in the same test database server, and a Redis of their own (see [Tests](apps/catalog-service/Readme.md#tests)). |
| `docker compose run --rm --no-deps frontend pnpm run test:unit` | The frontend's unit tests, with Vitest: components and hooks in jsdom, with the API faked. |
| `docker compose run --rm e2e` | The end-to-end tests, with Playwright, in [apps/frontend/e2e/](apps/frontend/e2e/): a real browser against the frontend and the API. |
| `docker compose run --rm load-test` | The consistency checks, with k6, in [apps/load-tests/](apps/load-tests/): requests sent to the running API at the same time, which fail when a result is wrong. |
| `deployments/gateway/tests/client-address.test.sh` | [The gateway's checks](deployments/gateway/tests/client-address.test.sh): which client address it passes to the services, with the settings of Compose and of Kubernetes. It runs the gateway's template in nginx in front of a fake service, so it needs only Docker. |

The tests' secrets are committed in [deployments/docker/test-secrets/](deployments/docker/test-secrets/): only the test containers use them, and those keep no data.

`pnpm test:containers`, on the host, runs the three services' tests one after another, through Turborepo (see [Checks](#checks)). It runs a service's tests only when the service, `packages/service-lib/` or the test containers' setup (the Compose files and the test secrets) changed since a run that passed, and replays that run's output otherwise. It builds a service's image again before its tests, so that a changed package or Dockerfile is in it. `pnpm test:containers --force` runs them all.

An app's `test:coverage` script runs its tests and measures how much of its code they run, with Vitest's `@vitest/coverage-v8`. It fails when the tests run less than a minimum share of the code's lines, statements, functions or branches (the ways that each `if` or `?:` can go): 90% for each service, and 70%, the program's minimum, for the frontend. It writes a report to the app's `coverage/` folder, which git ignores, and `coverage/index.html` shows each file's lines that no test runs. Generated code, the scripts that are run by hand and each service's `app.ts`, which only starts the service and stops it on a signal, don't count. The services' test containers run `test:coverage`, and each app measures this code:

| Command | What it measures |
|---|---|
| `docker compose run --rm core-service-test` | core-service's code, and service-lib's apart from its object storage: core-service's tests run service-lib's repo helpers, its tokens and its startup checks. |
| `docker compose run --rm media-service-test` | media-service's code and service-lib's object storage, which media-service's tests run. |
| `docker compose run --rm catalog-service-test` | catalog-service's code. |
| `docker compose run --rm --no-deps frontend pnpm run test:coverage` | The frontend's code. |

The end-to-end tests describe every behavior of a page, one test per behavior, so their names read as its documentation: `docker compose run --rm e2e pnpm exec playwright test --list` prints them. More about them:

- They run against the development services, in the gateway's network, with a Vite dev server of their own, which sends the API's paths to the gateway, as the gateway does in front of the app.
- [CI](#ci) runs them against the production images instead, with [compose.e2e.yaml](deployments/docker/compose.e2e.yaml), and the browser opens the production frontend behind the gateway. To run them this way on your machine, set `COMPOSE_FILE=deployments/docker/compose.yaml:deployments/docker/compose.prod.yaml:deployments/docker/compose.e2e.yaml` and start the API with `docker compose up --build --wait gateway` before `docker compose run --rm e2e`.
- They register real users, named `Playwright…` and `Читател…`, in the development database. To delete them: `delete from "user" where name like 'Playwright%' or name like 'Читател%';`. They sign up and sign in more often than the API's rate limit allows by default, so compose.dev.yaml and compose.e2e.yaml raise its limits: `REGISTER_RATE_LIMIT_MAX`, `SIGNIN_RATE_LIMIT_MAX` and `SIGNIN_RATE_LIMIT_PER_ADDRESS_MAX`.
- The failures that the API can't be made to produce on demand (a lost connection, a 500, an answer that isn't JSON, too many attempts) are faked in the browser, with `page.route`.
- After a run, `apps/frontend/playwright-report/index.html` shows each step of a failed test, with a trace.

The load tests send real requests to the running API, through the gateway, from many readers at once, and the end-to-end tests send them one at a time. They run with [k6](https://grafana.com/docs/k6/latest/), which runs the TypeScript files of [apps/load-tests/](apps/load-tests/) as they are, so the image has no build step. k6 drops the types without checking them: `pnpm check` runs `tsc` on the scripts. More about them:

- `docker compose run --rm load-test` runs [the consistency checks](apps/load-tests/scenarios/consistency.ts), each one a few requests sent at the same moment: the same reader's likes, the likes and comments of many readers, a post sent again with the same `Idempotency-Key`, and the same name registered twice. A check that fails fails the run. A run that passes doesn't prove that two requests can never get in each other's way: they reach the database milliseconds apart and may miss the moment when they would. These guarantees come from the database: unique keys, inserts that skip a row that's already there, and counts made when a post is read. core-service's integration tests make the requests meet on every run, with a lock on the table that lets them read it but holds their inserts until all of them wait.
- `docker compose run --rm load-test run /scripts/scenarios/reader-traffic.ts` runs [the readers' traffic](apps/load-tests/scenarios/reader-traffic.ts): readers who browse the feed, open posts, like, comment, search the books and sometimes publish, with a pause between steps. The run fails when more than 1% of the requests fail or when the slowest 5% take over a second. `-e PEAK_READERS=100`, before the service's name, sets the readers at the busiest time, and `-e HOLD=5m` how long that time lasts. Docker on a laptop doesn't give the numbers of a server, so use them to compare a run with an earlier one.
- Both register real readers, named `Loadtest…`, in the development database. To delete them: `delete from "user" where name like 'Loadtest%';`. The API's rate limits are raised by compose.dev.yaml and compose.e2e.yaml for the end-to-end tests, which lets the readers register.

### Checks

`pnpm check`, on the host, runs the checks that need no database: the builds, the type checks, the lint of the spec and of the order of declarations in each app, core-service's check for import cycles, the frontend's unit tests with their coverage and the SDK's generation.

It runs them with [Turborepo](https://turborepo.dev), configured in [turbo.json](turbo.json): it runs a script in every package that has it, and when a task's inputs (by default its package's files) haven't changed since a run that passed, it replays that run's saved result instead of running it again. The services' tests aren't part of it: the config they load reads the secrets that only their test containers have, so `pnpm test:containers` runs them.

The saved results are kept in two places:

- **The local cache**, in `.turbo/` on each machine.
- **The team's Remote Cache in Vercel**, which the team's machines share. A task that ran on one machine, in one clone or in one worktree, doesn't run again on another. Turborepo signs every result it uploads with the key in `TURBO_REMOTE_CACHE_SIGNATURE_KEY`, and ignores a downloaded result whose signature doesn't match, so that only the team's machines can put results in the cache.

To use the Remote Cache on a new machine:

1. Sign in to Vercel and link the repo to the team, from the repo's root: `pnpm exec turbo login`, then `pnpm exec turbo link`. The link is kept in `.turbo/config.json`, which git ignores.
2. Set `TURBO_REMOTE_CACHE_SIGNATURE_KEY` to the team's key, the same on every machine, in your shell's profile: `export TURBO_REMOTE_CACHE_SIGNATURE_KEY=<the key>` in `~/.zshrc`, or `[Environment]::SetEnvironmentVariable('TURBO_REMOTE_CACHE_SIGNATURE_KEY', '<the key>', 'User')` in PowerShell on Windows.

Without the sign-in or the key, the commands work as before, with the local cache only: Turborepo warns `artifact signature error` and uploads nothing. A result changes only when its inputs do, so a task whose inputs a turbo.json leaves out would be replayed after a change it misses; a package's turbo.json lists the files outside the package that its tasks read, e.g. the contracts that `api:generate` reads.

`pnpm run lint:fix` puts the declarations of every package in order.

### CI

GitHub Actions checks every commit that reaches `main` and every pull request into it, with [ci.yaml](.github/workflows/ci.yaml). A commit on `main` that passes goes to the public site: see [Deployment](#deployment). The work on `main-staging` reaches `main` through a pull request when a stage is done, and until then its commits are checked on the developer's machine, with the commands of [Tests](#tests) and [Checks](#checks). To check a branch in GitHub before that, run the workflow by hand: `gh workflow run ci.yaml --ref <branch>`.

The workflow's jobs run side by side, apart from `e2e`, which waits for `production-images`:

- `check` runs `pnpm check`, which measures the frontend's coverage too, and fails when a commit left out a file that the checks generate again, such as the frontend's SDK.
- `core-service-test`, `media-service-test` and `catalog-service-test` each run one service's tests and measure its coverage in its test container, through Turborepo, as `pnpm test:containers` does. A service whose tests run less than 90% of its code fails its job.
- `production-images` builds the images that the public site runs, one job per image: the services' and the frontend's, which hold the compiled code, and MinIO's. A Dockerfile or a dependency that breaks one of them fails the run. Each image keeps its layers in GitHub Actions' cache, so an image whose sources haven't changed comes out the same, and compiles its code with Turborepo, which takes it from the Remote Cache when an earlier build of the image compiled the same sources. A run on `main` pushes the images to GitHub's container registry, from where [the deploy](#deployment) pulls them.
- `gateway-test` runs the gateway's checks, so that a change to its template or to its settings in Compose or Kubernetes can't pass on the wrong client address to the services' rate limits.
- `e2e` runs the end-to-end tests and the load tests' consistency checks against the production images. It builds them again from the layers that `production-images` left in GitHub Actions' cache, creates secrets of its own and starts the images in Compose with [compose.e2e.yaml](deployments/docker/compose.e2e.yaml), so the images that the deploy pulls have passed the tests. When a test fails, the run keeps Playwright's report as an artifact, which the run's page offers for download.

MinIO's image, which compiles MinIO from source in about 5 minutes on GitHub's runners, is built by the jobs that need it, `production-images`, `e2e` and `media-service-test`, which share its layers in GitHub Actions' cache, so it compiles again only when [its Dockerfile](deployments/docker/minio/Dockerfile) changes. [compose.ci.yaml](deployments/docker/compose.ci.yaml), which CI adds to the development files, has the storage of `media-service-test` run that image instead of building its own.

The jobs share the team's Remote Cache with the developers' machines (see [Checks](#checks)), so a task whose inputs a passing run has already seen replays that run's result: the tests of a service that a commit doesn't change take seconds. The cache needs these settings of the repo in GitHub:

- the secret `TURBO_TOKEN`, a token that a member of the team creates in Vercel, under Account Settings → Tokens;
- the secret `TURBO_REMOTE_CACHE_SIGNATURE_KEY`, the team's key from the developers' machines;
- the variable `TURBO_TEAMID`, the team's id, which `pnpm exec turbo link` writes to `.turbo/config.json`.

Without them, as in a pull request from a fork, each job uses a cache of its own, which starts empty, and runs every task.

### Production

Production runs no `migrate` service, unless [Demo](#demo) adds it: run the migrations and the seeds by hand before starting, with the commands of the Production tab in [Installation](apps/docs/i18n/en/docusaurus-plugin-content-docs/current/02-getting-started/installation.mdx).

The demo readers sign in with the password of [readers.ts](apps/core-service/src/db/demo-data/readers.ts) in production too.

### Demo

[compose.demo.yaml](deployments/docker/compose.demo.yaml) goes on top of either environment, for looking around the app or showing it to others:

- Its one-off services run the migrations and load the seeds and the demo data on every start, in production too: after `catalog-seed`, `demo-seed` loads core-service's demo readers, posts and conversations, and then `catalog-demo-seed` loads the readers' reviews.
- The frontend's server fills in the forms that would start empty with sample data, such as a demo reader's name and password on Log in. It reads `PREFILL_FORMS` when it starts, so the environment's own images run the demo.
- It runs as a project of its own, `library-community-demo`, with a database and a storage of its own, on the ports of the environment it's added to.

Stop the environment's containers first, then start the demo:

```sh
docker compose down
docker compose -f deployments/docker/compose.yaml -f deployments/docker/compose.dev.yaml -f deployments/docker/compose.demo.yaml up --build
```

With `compose.prod.yaml` in place of `compose.dev.yaml`, it runs the production images. To start the demo by default, add `:deployments/docker/compose.demo.yaml` to `COMPOSE_FILE` in `.env`.

### Kubernetes

The demo in production runs in a kind cluster of three worker nodes, from the manifests in [deployments/kube/](deployments/kube/): the public site at https://library-community.space is such a cluster (see [Deployment](#deployment)). The app is on `http://localhost:31111`, where the gateway serves the frontend and, under `/api`, the API. To start it on your machine:

1. Create the cluster, which maps the gateway's port to the host:
   ```sh
   kind create cluster --config deployments/kube/kind-config.yaml
   ```
2. Install metrics-server, which measures how much CPU each Pod uses, so that the services can add copies under load. In kind it has to accept the nodes' self-signed certificates:
   ```sh
   kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml
   kubectl patch deployment metrics-server -n kube-system --type=json -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
   ```
3. Build the images that the Pods run, and load them into the cluster:
   ```sh
   docker build -f apps/core-service/Dockerfile --target production -t library-community-core-service:prod .
   docker build -f apps/media-service/Dockerfile --target production -t library-community-media-service:prod .
   docker build -f apps/catalog-service/Dockerfile --target production -t library-community-catalog-service:prod .
   docker build -f apps/frontend/Dockerfile --target production -t library-community-frontend:prod .
   docker build -t library-community-storage:dev deployments/docker/minio
   kind load docker-image library-community-core-service:prod library-community-media-service:prod library-community-catalog-service:prod library-community-frontend:prod library-community-storage:dev --name app-1-cluster
   ```
4. Create core-service's secrets from the same files as Compose, with the command in [core-service's readme](apps/core-service/Readme.md#secrets), and the gateway's template:
   ```sh
   kubectl create configmap gateway-template --from-file=default.conf.template=deployments/gateway/default.conf.template
   ```
5. Apply the manifests:
   ```sh
   kubectl apply -f deployments/kube/config.prod.yaml
   ```

The parts that keep no data, the three services, the gateway and the frontend, run two copies each, on different nodes, so a copy or a node that fails doesn't stop the app. The three services also add copies, up to four, when their copies' average CPU use passes 70% of what each copy requests, and remove them once they haven't been needed for five minutes: `kubectl get hpa` shows the use and the copies. The database, MinIO and Redis keep their data on disk and run one copy each, so the app stops while one of them is down. A Job runs each service's migrations once, and the service's copies wait for them before they start.

The Jobs run only the migrations, so the databases start without the seeds. To load the tags and the catalog of books and authors, run the seeds by hand once the copies are ready, core-service's first, since catalog-service's seed sends core-service the books' tags and copies: `kubectl exec deploy/core-service -- pnpm run db:seed`, then `kubectl exec deploy/catalog-service -- pnpm run db:seed`. Then sign up to try the app.

A finished Job doesn't run again, so after loading new images, delete the Jobs, apply the manifests again and replace the copies:

```sh
kubectl delete job core-migrate media-migrate catalog-migrate
kubectl apply -f deployments/kube/config.prod.yaml
kubectl rollout restart deployment core-service media-service catalog-service frontend
```

### Deployment

The public site, https://library-community.space, is the demo of [Kubernetes](#kubernetes), on `webhost`: a VM on a Windows PC, which Cloudflare reaches through a tunnel. [The VM's readme](deployments/webhost/README.md) covers the machine: how a request reaches the app, how to create the VM and how to run it.

[deploy.yaml](.github/workflows/deploy.yaml) deploys each commit on `main` once [CI](#ci) has passed on it. It runs on `webhost`, a GitHub Actions runner in the VM:

```mermaid
flowchart LR
    Commit["A commit on main"] --> CI["CI on GitHub's machines<br/>builds and pushes the images"]
    CI -->|"passed"| Pull["Deploy pulls the images<br/>on the runner webhost"]
    Pull --> Load["loads the new images<br/>into the worker nodes"]
    Load --> Migrate["runs the migrations<br/>of the changed services"]
    Migrate --> Replace["replaces the copies<br/>of the changed services"]
    Replace --> Clean["removes the images<br/>of earlier deploys"]
```

The deploy works this way:

- **Only the services that changed get new copies.** Each image's tag is the start of its image id, which stays the same as long as the image's content does, so the manifests name a new tag only for an image that changed, and Kubernetes replaces only that service's copies. A service with a new image runs its migrations again, in a new Job. The gateway gets new copies when its nginx template changes.
- **A deploy that changes no image takes about 20 seconds**, and one that changes every image a few minutes, most of it copying the images into the nodes.
- **The VM builds no images.** CI's `production-images` job pushes the images of each commit on `main` to GitHub's container registry, tagged with the commit, and the deploy pulls the images of the commit it deploys. [clean-images.yaml](.github/workflows/clean-images.yaml) deletes the older images from the registry every Monday and keeps the latest ten of each.
- **One deploy runs at a time**: a newer one waits for the running one to end.
- **A command to the cluster that times out is repeated**, up to three times, since copying many images can keep the VM busy enough for etcd, the cluster's store, to time out.
- **The deploy doesn't load the seeds.** A database that a deploy creates starts empty: load its seeds by hand, as [Kubernetes](#kubernetes) says.

To deploy by hand, for example again after a deploy that failed, run `gh workflow run deploy.yaml`, which deploys the latest commit on `main` once CI has pushed its images.

To go back to an earlier version, commit a revert of the change to `main`: CI builds the earlier images again, mostly from the layers in its cache, and the deploy pulls them. A migration that already ran stays in its database, since the revert doesn't roll it back. If the change added one, roll it back first, while the running image still holds the migration's file: `kubectl exec deploy/<service> -- pnpm run db:rollback`.

### The API contract

The API is designed first, in the contract of the service that answers the endpoint: [apps/core-service/openapi.yaml](apps/core-service/openapi.yaml), [apps/media-service/openapi.yaml](apps/media-service/openapi.yaml) or [apps/catalog-service/openapi.yaml](apps/catalog-service/openapi.yaml). The components that more than one uses, such as the `Unauthorized` response or the `Book` schema, are in [packages/openapi/shared.yaml](packages/openapi/shared.yaml). A change to an endpoint starts there, then:

1. **Contract:** join the contracts with `pnpm --filter @library-community/openapi run bundle`. It writes [packages/openapi/openapi.yaml](packages/openapi/openapi.yaml), with the API's description from [packages/openapi/api.yaml](packages/openapi/api.yaml), and that file is what the frontend and the docs site read. Commit it with the change.
2. **Service:** implement it, and update the controller's tests. Every error body is `{ code, message }`, with `issues` when the body, query or headers fail validation, as the spec gives it.
3. **Frontend:** regenerate the SDK with `docker compose exec frontend pnpm run api:generate`. It writes [apps/frontend/app/api/generated/](apps/frontend/app/api/generated/) with [@hey-api/openapi-ts](https://heyapi.dev), pinned to an exact version, since its 0.x releases break between minor versions. Commit the output, so that the editor and the dev server have it without generating it first. Never edit it by hand.
4. Check the contracts with `pnpm --filter @library-community/openapi run lint`.

The frontend calls the SDK through [app/api/client.ts](apps/frontend/app/api/client.ts): `send` turns a call into a neverthrow `ResultAsync`, and `toResult` gives its data, or its error body typed as the spec gives it for the operation. A call can also fail without an error body: no connection, an answer that isn't JSON, or a status the spec doesn't describe ([app/api/errors.ts](apps/frontend/app/api/errors.ts)).

### How the frontend reaches the API

The gateway serves the frontend and the API on one address, `http://localhost:3000`: it sends a path under `/api/` to the service that answers it, without the prefix, and every other path to the frontend (see [default.conf.template](deployments/gateway/default.conf.template)). The browser calls the API at `/api` on the page's own origin, so the app works on any address without a setting, and the browser sends the refresh token cookie with no CORS setup.

The API answers cross-origin requests only from the docs site's origin, `DOCS_ORIGIN`, which compose.dev.yaml sets to `http://localhost:3001`, so that the docs site's API page can send requests.

When the browser opens a Vite dev server itself, as the end-to-end tests do, the dev server sends `/api` to the gateway that `GATEWAY_URL` names.

[Auth.md](apps/core-service/src/features/auth/Auth.md#tokens) covers the tokens and the cookie.
