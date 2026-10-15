# Profile

[← Features](../Features.md)

What a user shows the other signed-in users about themselves, and how they change it. Its routes are in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml). It reads the user through the `UserService` of the [user module](../user/User.md), turns the names of the interests into tags through the `TagService` of the [tag module](../tag/Tag.md), and keeps the authors a user follows from the catalog of the [author module](../author/Author.md). Its tables are deleted with the user, through their foreign keys.

## Limitations

- When two `PUT`s replace the same section at once, e.g. from two tabs, the one that runs last stays. That's acceptable while only the profile's owner writes it.
