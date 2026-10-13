# User

[← Features](../Features.md)

Users and their credentials, and the signed-in user's own account. Its routes are in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml). Other modules use it through the `UserService` from [index.ts](./index.ts).

1. [The password hash](#the-password-hash)
2. [Deleting an account](#deleting-an-account)
3. [Limitations](#limitations)

## The password hash

A `User` is `{ id, name }`. A method that also returns the bcrypt hash says so with its type, `UserWithPasswordHash`. Deleting an account checks the password inside this module, so the hash doesn't leave it.

## Deleting an account

```mermaid
flowchart LR
  request(["DELETE /me"]) --> token{access token valid?}
  token -->|no| unauthorized([401])
  token -->|yes| body{"body has a password?"}
  body -->|no| invalid([400 INVALID_BODY])
  body -->|yes| password{"password matches the user's hash?"}
  password -->|no| wrong([403 WRONG_PASSWORD])
  password -->|"no such user"| gone([401 INVALID_ACCESS_TOKEN])
  password -->|yes| deleted["user deleted, with their refresh tokens"] --> cleared([204, refreshToken cookie cleared])
```

The refresh tokens go with the user through the foreign key of `refresh_token` (`ON DELETE CASCADE`), so the user is signed out on every device.

## Limitations

- What happens to a deleted user's posts and comments is open: it's decided with the tables that hold them, since a foreign key to `user` without `ON DELETE CASCADE` would make `DELETE /me` fail with a 500.
- The deleted user's access token still passes the auth middleware until it expires, at most 15 minutes later, as after sign-out ([Auth.md](../auth/Auth.md#limitations)). `/me` answers it with 401, since it looks the user up, and so has to any later route that needs the user.
