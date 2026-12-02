# Book

[← Features](../Features.md)

core-service's copy of the books that posts are about. catalog-service keeps the catalog itself, with the books' tags, the reviews and the recommendations (see [its Book.md](../../../../catalog-service/src/features/book/Book.md)). Other modules use this one through [index.ts](./index.ts).

1. [The copy](#the-copy)
2. [Limitations](#limitations)

## The copy

The `book` table keeps, for each of catalog-service's books, its id, its Open Library key, its title, its authors, the year it was first published, the id of its cover and its area. The posts point to it with `content.bookId`, and the queries of the walls and the feeds join it to show a post's book and to filter the posts by book and by area, without calling catalog-service.

catalog-service's books seed saves every book in it with `PUT /internal/books`, which [apps/core-service/openapi.internal.yaml](../../../openapi.internal.yaml) describes: a book whose id the copy has is updated, and a new one is added. The ids are catalog-service's, so the table has no sequence of its own.

A new post about a book names it by its key, and `getBookIdBy(openLibraryKey)` finds it in the copy; a key that the copy doesn't have gets `422 UNKNOWN_BOOK`.

## Limitations

- The copy changes only when catalog-service's seed runs, since the catalog changes only then. If books are ever added or edited in catalog-service while it runs, it will send them the same way.
- A book that catalog-service no longer has stays in the copy, and its posts keep it. The seed never deletes a book, so this can't happen yet.
