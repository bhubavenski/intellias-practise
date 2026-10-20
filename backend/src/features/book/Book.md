# Book

[← Features](../Features.md)

The catalog of programming books that posts are about. Its routes are in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml), and other modules use it through [index.ts](./index.ts).

A book is a work of Open Library, by its key, such as `OL17618370W`, with an area, such as `frontend`, and tags, such as React, from the shared tags. Only the catalog's books exist for the app: a post can be about one of them only, and the app never asks Open Library for a book, since it couldn't tell whether a new one is about programming at all.

1. [Where the books come from](#where-the-books-come-from)
2. [Searching](#searching)
3. [Limitations](#limitations)

## Where the books come from

```mermaid
flowchart LR
  ol[(Open Library's Search API)] -->|npm run db:fetch-books| file["seeds/open-library-books.json<br/>committed"]
  file -->|npm run db:seed| tables[(book, book_tag_xref, tag)]
```

[fetch-open-library-books.script.ts](../../db/fetch-open-library-books.script.ts) searches Open Library once for each of its topics, such as React or Machine learning, and takes the 100 works that most of Open Library's readers have, among those with at least 3. Every search keeps to English books about computing that aren't fiction, since a title alone also finds novels and plays: "typescript" is also the word for a typed manuscript.

A book gets a tag for each topic that found it, and the area that most of those topics are in, so that a book on Kali Linux, found by Linux, Security and Ethical hacking, is a security book. A review of the file left out the works that don't teach programming, such as memoirs, popular science and conference proceedings; [excluded-open-library-books.ts](../../db/excluded-open-library-books.ts) keeps them out of the next runs.

The file is committed, so every database gets the same books without a request to Open Library, and a new run's diff shows the books that changed. The [seeds](../../db/Db.md#seeds) load it, with the tags it names.

## Searching

`GET /books` finds the books that match every filter given: an area, a tag, and a query in the title or the authors, which matches part of a word, or a typo, with pg_trgm, as tags do. With a query, the closest matches come first.

## Limitations

- The catalog is what Open Library's readers had when the script last ran, and grows only when it runs again and its new books are reviewed. A user can't add a book that's missing. If that turns out to matter, users will suggest books, which a moderator adds.
- Some books are in a neighbouring area, e.g. a book on data structures in C, found by C, C++ and Data structures, is a languages book. A list of areas to override in the script can fix the ones that matter.
- Topics such as Rust, TypeScript or Redis have few books, since Open Library's readers have read few of them.
- The covers come straight from Open Library's cover service, so a page with covers asks it for them.
