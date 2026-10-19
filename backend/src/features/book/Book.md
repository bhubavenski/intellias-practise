# Book

[← Features](../Features.md)

The books that posts are about, from Open Library's catalog of works. Its route is in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml), and other modules use it through [index.ts](./index.ts).

1. [Searching](#searching)
2. [Storing a book](#storing-a-book)
3. [Limitations](#limitations)

## Searching

`GET /books` asks two places at once, and answers the books of the first, then those of the second that the first doesn't have:

| Where                                                              | Matches                                                                         | When it fails                                                                                                 |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| The `book` table: the books that posts link                        | part of a word of the title or the authors, or a typo, with pg_trgm, as tags do | —                                                                                                             |
| Open Library's Search API, in [open-library.ts](./open-library.ts) | whole words, and the last word as the start of a longer one                     | after 3 seconds, or any answer of another shape, the search answers the stored books alone and logs a warning |

Open Library's search is Solr's, where punctuation is syntax, so `toSolrQuery` turns anything but letters and digits into spaces, which also keeps a user from writing a field such as `title:`, and adds `*` to the last word: `clean cod` asks for `clean cod*`, which finds Clean Code while it's typed.

## Storing a book

A book is stored the first time a post links it, by its work key, such as `OL17618370W`: Open Library is asked for that one work, and its title, authors, year and cover go to the `book` table. Later posts read the row. The table's `searchText`, the title and the authors lowercased, is written with it for the search.

A key that Open Library doesn't have answers `UNKNOWN_BOOK`; a book that isn't stored, while Open Library can't be reached, `BOOK_CATALOG_UNAVAILABLE`.

## Limitations

- Open Library's results aren't cached, so every search asks it. The book catalog service of the project's plan will put a Redis cache in front of it.
- A stored book keeps what Open Library said when it was first linked. Its row is refreshed only if the book is stored again, which nothing does yet.
- The covers come straight from Open Library's cover service, so a page with covers asks it for them.
