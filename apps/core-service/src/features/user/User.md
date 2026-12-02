# User

[← Features](../Features.md)

Users and their credentials, and the signed-in user's own account. Its routes are in the contract, [apps/core-service/openapi.yaml](../../../openapi.yaml). Other modules use it through the `UserService` from [index.ts](./index.ts).

1. [The password hash](#the-password-hash)
2. [The email](#the-email)
3. [Deleting an account](#deleting-an-account)
4. [Limitations](#limitations)

## The password hash

A `User` is `{ id, name }`. A method that also returns the bcrypt hash says so with its type, `UserWithPasswordHash`. Deleting an account checks the password inside this module, so the hash doesn't leave it.

## The email

A user's email is stored as they wrote it, and no two users have one that differs only in case: the unique index `user_email_key` is on `lower(email)`. A method that returns the email returns an `Account`, which also says whether the email is public. The user always sees their own; the [profile module](../profile/Profile.md) shows it to the other users only when it's public.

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
  password -->|yes| deleted["in one transaction: the user's content deleted, then the user with their refresh tokens, and the user.deleted event written"] --> cleared([204, refreshToken cookie cleared])
```

The user's posts and reposts, their rows in `content`, are deleted first, in the same transaction as the user. Deleting the user alone would delete their images before their posts, and a post's cover can't be deleted while the post shows it (`post_cover_image_fkey` is `ON DELETE RESTRICT`). Everything else the user made, such as comments, likes and book reviews, goes with the user through `ON DELETE CASCADE`.

The refresh tokens go with the user through the foreign key of `refresh_token` (`ON DELETE CASCADE`), so the user is signed out on every device.

The same transaction writes the `user.deleted` event to the [outbox](../outbox/Outbox.md). media-service gets it within seconds and deletes the user's images, also the ones that nothing showed.

## Limitations

- The email isn't verified, so a user can sign up with an address that isn't theirs, and its owner then gets `USER_TAKEN` on `POST /register` and `EMAIL_TAKEN` on `PUT /me/email`. Verification will come with the first feature that sends mail.
- The deleted user's access token still passes the auth middleware until it expires, at most 15 minutes later, as after sign-out ([Auth.md](../auth/Auth.md#limitations)). `/me` answers it with 401, since it looks the user up, and so has to any later route that needs the user.
