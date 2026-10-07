# Authentication

[← Features](../Features.md)

Registering and signing in. Auth owns the HTTP side of both: it validates the request, calls the [user feature](../user/User.md) for the user and its password, and turns the outcome into a response. Sessions are still in progress: see [Sessions](#sessions).

1. [Endpoints](#endpoints)
2. [How a request flows](#how-a-request-flows)
3. [From error to response](#from-error-to-response)
4. [Sessions](#sessions)
5. [Files](#files)
6. [Tests](#tests)
7. [Limitations](#limitations)

## Endpoints

Both take the same JSON body, checked by `authSchema` in [auth.schema.ts](./auth.schema.ts): a non-empty `name` and a non-empty `password`. Any other field is dropped.

```json
{ "name": "ivan", "password": "secret-1" }
```

### POST /register

Creates a user, with its password hashed.

| Status | Body | When |
|---|---|---|
| 201 | `{ "user": { "id": 1, "name": "ivan" } }` | The user was created. The password is never sent back. |
| 400 | `{ "error": [ ...zod issues ] }` | The body doesn't match `authSchema`. |
| 400 | `{ "errorMessage": "Bad Request" }` | The body isn't valid JSON. |
| 409 | `{ "errorMessage": "User with this name already exists" }` | The name is taken. |
| 500 | `{ "errorMessage": "Internal server error" }` | Anything unexpected, e.g. the database is down. |

### POST /signin

Checks a name and a password.

| Status | Body | When |
|---|---|---|
| 200 | `{ "message": "Signed in successfully" }` | The password matches the user's. |
| 400 | `{ "error": [ ...zod issues ] }` | The body doesn't match `authSchema`. |
| 400 | `{ "errorMessage": "Bad Request" }` | The body isn't valid JSON. |
| 401 | `{ "errorMessage": "Wrong name or password" }` | There's no user with this name, or the password is wrong. |
| 500 | `{ "errorMessage": "Internal server error" }` | Anything unexpected. |

## How a request flows

```
POST /register   controller ── parseBody ── register ── userService.createUser ── hash ── userRepo.create
POST /signin     controller ── parseBody ── signin ── userService.getUser ── bcrypt.compare
```

Each route runs its steps inside neverthrow's `safeTry`, where `yield*` unwraps an `ok` Result, or returns the `err` one right away:

```ts
const logicResult = await safeTry(async function* () {
  const body = yield* parseBody(ctx.request.body, authSchema);
  return await service.register(body);
});
```

- `parseBody` turns zod's result into a `Result`, so that validation can stop the route like any other step.
- The service has no HTTP in it: `register` passes the user to the user service's `createUser`, and `signin` gets the user with its `getUser` and compares the passwords with bcrypt.
- The route then `match`es the Result: the value becomes the success response, and the error goes to `sendLoginError`.

Auth reaches the user feature only through the `UserService` that `createAuthService(userService)` receives, typed from [user/index.ts](../user/index.ts). It never queries the `user` table itself. [create-app.ts](../../create-app.ts) builds both services with their real dependencies.

## From error to response

The errors a route can get are listed in the `LoginError` union in [auth.controller.ts](./auth.controller.ts), and `sendLoginError` turns each one into a response:

| Error | From | Response |
|---|---|---|
| `INVALID_BODY` | `parseBody` | 400, with zod's issues |
| `USER_NOT_FOUND` | `userService.getUser` | 401 `Wrong name or password` |
| `WRONG_PASSWORD` | `signin` | 401 `Wrong name or password` |
| `DUPLICATE_KEY` | `userRepo.create` | 409, naming the key when it's known: see [Handling the result](../../lib/repo/Repo.md#handling-the-result) |

`USER_NOT_FOUND` and `WRONG_PASSWORD` get the same response, so that `/signin` doesn't tell which names exist.

Errors that are thrown instead of returned, such as a lost database connection or a failed hash, never reach `sendLoginError`: [global-exception.ts](../../lib/middleware/global-exception.ts) answers them with a 500. A body that isn't valid JSON fails in the body parser, before the route runs, and the same handler answers it with a 400.

## Sessions

Signing in doesn't create a session yet: `/signin` only confirms the credentials. Sessions, with their table and a guard for the routes that need a signed-in user, are still to come.

## Files

| File | What it does |
|---|---|
| [auth.controller.ts](./auth.controller.ts) | `createAuthRouter(service)`: the routes, `parseBody` and `sendLoginError`. |
| [auth.service.ts](./auth.service.ts) | `register` and `signin`. |
| [auth.schema.ts](./auth.schema.ts) | `authSchema`: the request body of both routes. |
| [tests/](./tests/) | The unit and integration tests, see [Tests](#tests). |

## Tests

- [auth.controller.spec.ts](./tests/auth.controller.spec.ts) tests the routes with a fake service, passed to `createApp`, so nothing reaches the database. It covers each response of `/register` and `/signin`.
- [auth.service.spec.ts](./tests/auth.service.spec.ts) tests `register` and `signin` with a fake user service, passed to `createAuthService`.
- [auth.controller.int.spec.ts](./tests/auth.controller.int.spec.ts) tests both routes end to end, against the test database: the user is saved with its password hashed, a taken name gets 409, and only the right credentials sign in.

## Limitations

- There are no sessions yet, so a client that signed in has nothing to show for it on the next request.
- Names can still be found out: `/register` answers 409 for a taken name, and `/signin` answers a missing user faster than a wrong password, since it skips `bcrypt.compare`.
- The 400 for an invalid body has a different shape (`{ error }`) from every other error (`{ errorMessage }`).

## See also

- [User.md](../user/User.md): the users and their passwords
- [Repo.md](../../lib/repo/Repo.md): the repo layer, and the errors it returns
- [Features.md](../Features.md): how a feature is laid out
