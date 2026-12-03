# Author

[← Features](../Features.md)

core-service's copy of the authors that users follow. catalog-service keeps the catalog itself and its search (see [its Author.md](../../../../catalog-service/src/features/author/Author.md)). Other modules use this one through [index.ts](./index.ts).

1. [The copy](#the-copy)
2. [Limitations](#limitations)

## The copy

The `author` table keeps, for each of catalog-service's authors, its id, its Open Library key, its name and its work with the most editions. A profile shows the authors that its user follows from it, and the search of users finds the users who follow an author by its key, without calling catalog-service.

catalog-service's authors seed saves every author in it with `PUT /internal/authors`, which [apps/core-service/openapi.internal.yaml](../../../openapi.internal.yaml) describes: an author whose id the copy has is updated, and a new one is added. The ids are catalog-service's, which its search answers, so the frontend sends `PUT /me/followed-authors` the ids it got from catalog-service, and core-service checks them in the copy.

## Limitations

- The copy changes only when catalog-service's seed runs, since the catalog changes only then.
- An author that catalog-service no longer has stays in the copy. The seed never deletes an author, so this can't happen yet.
