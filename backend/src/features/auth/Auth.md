# Authentication

[← Features](../Features.md)

Registering and signing in. Auth validates the request, uses the [user module](../user/User.md) for the user and its password, and turns the outcome into a response.

## Endpoints

Both take the same JSON body: a non-empty `name` and a non-empty `password`. Any other field is dropped.

```json
{ "name": "ivan", "password": "secret-1" }
```

### POST /register

Creates a user, with its password hashed.

| Status | Body | When |
|---|---|---|
| 201 | `{ "user": { "id": 1, "name": "ivan" } }` | The user was created. The password is never sent back. |
| 400 | `{ "error": [ ...validation issues ] }` | The body is invalid. |
| 400 | `{ "errorMessage": "Bad Request" }` | The body isn't valid JSON. |
| 409 | `{ "errorMessage": "User with this name already exists" }` | The name is taken. |
| 500 | `{ "errorMessage": "Internal server error" }` | Anything unexpected, e.g. the database is down. |

### POST /signin

Checks a name and a password.

| Status | Body | When |
|---|---|---|
| 200 | `{ "message": "Signed in successfully" }` | The password matches the user's. |
| 400 | `{ "error": [ ...validation issues ] }` | The body is invalid. |
| 400 | `{ "errorMessage": "Bad Request" }` | The body isn't valid JSON. |
| 401 | `{ "errorMessage": "Wrong name or password" }` | There's no user with this name, or the password is wrong. Both get the same answer, so that `/signin` doesn't tell which names exist. |
| 500 | `{ "errorMessage": "Internal server error" }` | Anything unexpected. |

## How a request flows

```mermaid
flowchart LR
  client([client]) -->|request| controller[auth controller]
  controller -->|valid body| service[auth service]
  service --> users[user service] --> repo[user repo] --> db[(PostgreSQL)]
  service -->|"Result: ok or err"| controller
  controller -->|"2xx, or 4xx for an err"| client
  controller -. thrown error .-> handler[global exception handler]
  handler -. 500 .-> client
```

## Sessions

Signing in doesn't create a session yet: `/signin` only confirms the credentials. Sessions, with their table and a guard for the routes that need a signed-in user, are still to come.

## Tests

The controller tests use a fake service, so they don't need the database. The integration tests run the routes against the test database: see [Tests](../../../Readme.md#tests) in the readme.

## Limitations

- There are no sessions yet, so a client that signed in has nothing to show for it on the next request.
- Names can still be found out: `/register` answers 409 for a taken name, and `/signin` answers a missing user faster than a wrong password, since it skips `bcrypt.compare`.
- The 400 for an invalid body has a different shape (`{ error }`) from every other error (`{ errorMessage }`).
