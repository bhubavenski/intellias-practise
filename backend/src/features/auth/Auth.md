# Authentication

[← Features](../Features.md)

Registering, signing in and out, and refreshing the access token. Auth validates the request, uses the [user module](../user/User.md) for the user and its password, issues the tokens, and turns the outcome into a response.

## Endpoints

`/register` and `/signin` take the same JSON body: a non-empty `name` and a non-empty `password`. Any other field is dropped.

```json
{ "name": "ivan", "password": "secret-1" }
```

### POST /register

Creates a user, with its password hashed, and signs it in: it issues the tokens like `/signin`.

| Status | Body | When |
|---|---|---|
| 201 | `{ "user": { "id": 1, "name": "ivan" }, "accessToken": "..." }` | The user was created. The password is never sent back. |
| 400 | `{ "error": [ ...validation issues ] }` | The body is invalid. |
| 400 | `{ "errorMessage": "Bad Request" }` | The body isn't valid JSON. |
| 409 | `{ "errorMessage": "User with this name already exists" }` | The name is taken. |
| 500 | `{ "errorMessage": "Internal server error" }` | Anything unexpected, e.g. the database is down. |

### POST /signin

Checks a name and a password, and issues the tokens: the access token in the body, the refresh token in the `refreshToken` cookie (`httpOnly`, `SameSite=Strict`, expiring with the token).

| Status | Body | When |
|---|---|---|
| 200 | `{ "accessToken": "..." }` | The password matches the user's. |
| 400 | `{ "error": "Invalid body" }` | The body is invalid. |
| 400 | `{ "errorMessage": "Bad Request" }` | The body isn't valid JSON. |
| 401 | `{ "error": "Username or password is incorrect" }` | There's no user with this name, or the password is wrong. Both get the same answer, so that `/signin` doesn't tell which names exist. |
| 500 | `{ "errorMessage": "Internal server error" }` | Anything unexpected. |

### POST /refresh

Gives a new access token for the refresh token in the cookie. The refresh token itself stays the same.

| Status | Body | When |
|---|---|---|
| 200 | `{ "accessToken": "..." }` | The refresh token is valid and not revoked. |
| 401 | `{ "errorMessage": "Missing refresh token" }` | There's no `refreshToken` cookie. |
| 401 | `{ "errorMessage": "Refresh token expired" }` | The refresh token is older than 7 days. |
| 401 | `{ "errorMessage": "Invalid refresh token" }` | It's revoked, malformed, signed with another secret, or an access token. |

### POST /signout

Revokes the refresh token in the cookie and clears the cookie. Always 204: without a cookie, or with an invalid token, there's nothing to revoke. The access token keeps working until it expires, at most 15 minutes.

## How a request flows

```mermaid
flowchart LR
  client([client]) -->|request| controller[auth controller]
  controller -->|"valid body, or the cookie"| service[auth service]
  service --> users[user service] --> userRepo[user repo] --> db[(PostgreSQL)]
  service --> tokens[tokens: sign and verify]
  service --> tokenRepo[refresh token repo] --> db
  service -->|"Result: ok or err"| controller
  controller -->|"2xx, or 4xx for an err"| client
  controller -. thrown error .-> handler[global exception handler]
  handler -. 500 .-> client
```

## Tokens

The tokens are JSON Web Tokens, signed with HS256 and `JWT_SECRET`, which the backend reads from the `jwt_secret` secret:

| Token | Lives | Used for |
|---|---|---|
| access | 15 minutes | every request that needs a signed-in user, in `Authorization: Bearer <access token>` |
| refresh | 7 days | only `POST /refresh` and `POST /signout`, in the `httpOnly` `refreshToken` cookie, out of reach of JavaScript |

Each token carries the user's id in `sub` and its kind in `type`, so a refresh token is rejected where an access token is expected, and the other way round.

Every refresh token is also stored, by its `jti`, in the `refresh_token` table: registering and signing in add it, `/refresh` accepts only a stored one, and sign-out deletes it, which revokes it. Deleting a user deletes their tokens.

The API allows requests with cookies from one origin only, `CORS_ORIGIN`: the frontend's, `http://localhost:5173` by default (see [env.example](../../../env.example)). A frontend there gets and sends the cookie by calling the API with `credentials: 'include'`. `localhost:5173` and `localhost:3000` are the same site, since the port doesn't count, so the `SameSite=Strict` cookie is sent.

`createAuthMiddleware(jwtSecret)` guards the routes that need a signed-in user: it checks the access token, sets `ctx.state.auth = { userId, token }` for the routes after it, and calls `next()`. Otherwise it answers 401 with the reason: a missing or malformed header, an expired token, or an invalid one. No route uses it yet.

## Tests

The controller and service tests use fakes, so they don't need the database. The integration tests run the routes and the token table against the test database: see [Tests](../../../Readme.md#tests) in the readme.

## Limitations

- The access token can't be revoked: it keeps working until it expires, up to 15 minutes after sign-out.
- The client keeps the access token in JavaScript to send it in the `Authorization` header, where an XSS attack could read it.
- The refresh token isn't rotated, and expired rows stay in `refresh_token` until something cleans them up.
- `/register` saves the user and its refresh token in two separate writes, not in a transaction. If the second one fails, e.g. the database goes down between them, the client gets a 500 although the user is saved: registering again answers 409, and `/signin` works. A user without a refresh token is valid, like any signed-out user, so nothing in the data breaks.
- The cookie isn't `Secure` yet, so it's also sent over plain HTTP. Behind HTTPS in production it should be.
- The frontend and the API have to be on the same site, e.g. `app.example.com` and `api.example.com`: the cookie is `SameSite=Strict`, so the browser doesn't send it to an API on another domain.
- Names can still be found out: `/register` answers 409 for a taken name, and `/signin` answers a missing user faster than a wrong password, since it skips `bcrypt.compare`.
- Error bodies differ: most are `{ errorMessage }`, while the 400 for an invalid body and the errors of `/signin` are `{ error }`.
