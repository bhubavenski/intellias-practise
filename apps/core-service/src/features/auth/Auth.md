# Authentication

[← Features](../Features.md)

Registering, signing in and out, and refreshing the access token. Auth validates the request, uses the [user module](../user/User.md) for the user and its password, issues the tokens, and turns the outcome into a response.

## Contents

- [The API](#the-api)
- [How a request flows](#how-a-request-flows)
- [Tokens](#tokens)
- [Tests](#tests)
- [Limitations](#limitations)

## The API

The endpoints, what they take and what they answer, with every error code, are in the contract: [apps/core-service/openapi.yaml](../../../openapi.yaml). core-service implements it and the frontend's SDK is generated from it, so an endpoint changes there first.

## How a request flows

```mermaid
flowchart LR
  client([client]) -->|"/refresh, /signout"| controller[auth controller]
  client -->|"/register, /signin"| limit[rate limit]
  limit -->|under the limit| controller
  limit -. over the limit .-> handler
  controller -->|"valid body, or the cookie"| service[auth service]
  service --> users[user service] --> userRepo[user repo] --> db[(PostgreSQL)]
  service --> tokens[tokens: sign and verify]
  service --> tokenRepo[refresh token repo] --> db
  service -->|"Result: ok or err"| controller
  controller -->|"2xx, or 4xx for an err"| client
  controller -. thrown error .-> handler[global exception handler]
  handler -. "429, or 500" .-> client
```

## Tokens

The tokens are JSON Web Tokens, signed with RS256. core-service signs them with the private key from the `jwt_private_key` secret, and every service checks them with the public key from `jwt_public_key`, so a service that only checks tokens can't issue one:

| Token | Lives | Used for |
|---|---|---|
| access | 15 minutes | every request that needs a signed-in user, in `Authorization: Bearer <access token>` |
| refresh | 7 days | only `POST /refresh` and `POST /signout`, in the `refreshToken` cookie, which is `httpOnly`, out of reach of JavaScript, and `Secure` over HTTPS |

Each token carries the user's id in `sub` and its kind in `type`, so a refresh token is rejected where an access token is expected, and the other way round.

Every refresh token is also stored, by its `jti`, in the `refresh_token` table: registering and signing in add it, `/refresh` accepts only a stored one, and sign-out deletes it, which revokes it. Deleting a user deletes their tokens.

The frontend calls the API at `/api` on its own origin, through the gateway, so the browser sends the `SameSite=Strict` cookie with no CORS setup. From another origin, the API allows requests with cookies only from the docs site's, `DOCS_ORIGIN`, when it's set (see [compose.yaml](../../../../../deployments/docker/compose.yaml)), and a page there sends the cookie by calling the API with `credentials: 'include'`.

The cookie is `Secure`, so the browser sends it only over HTTPS, when the browser sent the request that set it over HTTPS. The API itself is reached over plain HTTP, behind the gateway, so it reads the browser's scheme from `X-Forwarded-Proto` (Koa's `app.proxy`), which Cloudflare sets on the public site. On `http://localhost` in development the cookie isn't `Secure`, since Koa refuses to set a `Secure` cookie over plain HTTP.

`createAuthMiddleware(jwtPublicKey)`, from the shared package `@library-community/service-lib`, guards a route that needs a signed-in user: it checks the access token in the `Authorization` header, sets `ctx.state.auth = { userId, token }` for the handlers after it, and calls `next()`. Otherwise it answers 401, with a code that says whether the token is missing, expired or invalid.

## Tests

The controller and service tests use fakes, so they don't need the database. The integration tests run the routes and the token table against the test database: see [Tests](../../../Readme.md#tests) in the readme.

## Limitations

- The access token can't be revoked: it keeps working until it expires, up to 15 minutes after sign-out.
- The client keeps the access token in JavaScript to send it in the `Authorization` header, where an XSS attack could read it.
- The refresh token isn't rotated, and expired rows stay in `refresh_token` until something cleans them up.
- `/register` saves the user and its refresh token in two separate writes, not in a transaction. If the second one fails, e.g. the database goes down between them, the client gets a 500 although the user is saved: registering again answers 409, and `/signin` works. A user without a refresh token is valid, like any signed-out user, so nothing in the data breaks.
- The frontend and the API have to be on the same site, e.g. `app.example.com` and `api.example.com`: the cookie is `SameSite=Strict`, so the browser doesn't send it to an API on another domain.
- The rate limit keeps its counts in Redis, under `rate-limit:register:<address>`, `rate-limit:signin:<name hash>:<address>` and `rate-limit:signin-per-address:<address>`, so every instance of the API shares them and a restart doesn't reset them. While Redis doesn't answer, also when the API starts before it, `/register` and `/signin` answer 500 within a second, so the limit isn't switched off; that's acceptable because Redis runs next to the API, in the same Compose project or Kubernetes cluster.
- `/register` counts the requests from each address. `/signin` counts them for each account name from each address, and also all the sign-ins from each address against a higher limit, so that one address can't try a password on many names. Readers behind one router, such as a university's network, share an address: they share the `/register` limit and the per-address `/signin` limit, but each of their names keeps a count of its own.
- The rate limit takes the client's address from the last one in `X-Forwarded-For` (Koa's `app.proxy` with `maxIpsCount: 1`), which the gateway sets in place of any that the client sent. The API trusts that header, so it must be reachable only through the gateway: in Compose it opens no port to the host, and in Kubernetes its Service has no node port.
- In Kubernetes, the gateway's NodePort Service keeps the default `externalTrafficPolicy: Cluster`, under which a node replaces the client's address with its own, so all clients would count as one address. On the public site, which runs in kind behind a Cloudflare tunnel, every request reaches the gateway from a node's address, so the gateway takes the visitor's address from Cloudflare's `CF-Connecting-IP` header instead, as [its template](../../../../../deployments/gateway/default.conf.template) says. A cluster that serves clients from other machines will need `externalTrafficPolicy: Local`, with a copy of the gateway on every node that takes requests, or an ingress controller that passes the client's address on; it gets one of them when the app moves to such a cluster.
- Names and emails can still be found out: `/register` answers 409 for a taken name or email, and `/signin` answers a missing user faster than a wrong password, since it skips `bcrypt.compare`.
