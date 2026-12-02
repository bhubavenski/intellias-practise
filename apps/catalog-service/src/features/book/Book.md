# Book

[← catalog-service](../../../Readme.md)

The catalog of programming books that the library lists and posts are about, and the readers' reviews of them. Its routes are in the contract, [apps/catalog-service/openapi.yaml](../../../openapi.yaml). core-service keeps a copy of the books, which the posts point to.

A book is a work of Open Library, by its key, such as `OL17618370W`, with an area, such as `frontend`, and tags, such as React, from core-service's shared tags. Only the catalog's books exist for the app: a post can be about one of them only, and the app never asks Open Library for a book, since it couldn't tell whether a new one is about programming at all.

1. [Where the books come from](#where-the-books-come-from)
2. [Lists and counts](#lists-and-counts)
3. [Reviews](#reviews)
4. [Recommendations](#recommendations)
5. [Limitations](#limitations)

## Where the books come from

```mermaid
flowchart LR
  ol[(Open Library's Search API)] -->|pnpm run db:fetch-books| file["db/generated/open-library-books.generated.json<br/>committed"]
  file -->|pnpm run db:seed| tables[(book, book_tag_xref)]
  file -->|"the topics, by name"| core[core-service's tags]
  core -->|"their ids"| tables
```

[fetch-open-library-books.script.ts](../../db/scripts/fetch-open-library-books.script.ts) searches Open Library once for each of its topics, such as React or Machine learning, and takes the 100 works that most of Open Library's readers have, among those with at least 3. Every search keeps to English books about computing that aren't fiction, since a title alone also finds novels and plays: "typescript" is also the word for a typed manuscript.

A book gets a tag for each topic that found it, and the area that most of those topics are in, so that a book on Kali Linux, found by Linux, Security and Ethical hacking, is a security book. A review of the file left out the works that don't teach programming, such as memoirs, popular science and conference proceedings; [excluded-open-library-books.ts](../../db/scripts/excluded-open-library-books.ts) keeps them out of the next runs.

The file is committed, so every database gets the same books without a request to Open Library, and a new run's diff shows the books that changed. The [seeds](../../../Readme.md#seeds) load it, with the tags it names, which core-service finds or creates.

## Lists and counts

`GET /books` lists a page of the books that match every filter given, and how many match in all, so that a client can number the pages. A book matches a query when its title or authors contain part of a word of it, also with a typo, through pg_trgm, as tags do. It's enough for a book to be in one of the chosen areas, but it must have all the chosen tags, so that adding a tag narrows the list. A filter on a scale compares the average of the scores that the book's reviews give on that scale, so a book without such scores is left out.

The best rated books come first by default. A book's place doesn't come from its plain average, which would put a book with one review of 5 above one with 40 reviews of 4.6: [book.repo.ts](./book.repo.ts) counts every book as if it also had a few reviews with the catalog's average score, which a book with few reviews stays close to and a book with many outweighs.

`GET /books/counts` answers, for the same filters, how many books each area and each tag would list. An area's count leaves the area filter out, so that it tells what choosing another area would show.

## Reviews

A user has one review of a book, which shows the user's name and avatar from the [copy of the users](../user/User.md): an overall score from 1 to 5, scores on five other scales when they choose to (`ReviewScores` in the [contract](../../../openapi.yaml) says what each one measures), and a text that may be empty. Saving again replaces it. A book's page gets the average and the number of scores on each scale, and the signed-in user's own review.

The averages are counted from `book_review` on every request; nothing keeps them in the `book` table.

## Recommendations

`GET /books/recommendations` takes the signed-in user's interests, the tags of their profile, which are the same tags that the books have. core-service keeps the interests, so the recommendations ask it for them on every request, and answer `503 CORE_SERVICE_UNAVAILABLE` while it doesn't answer. The books with the most of those tags come first, and among them the best rated, in the same order as the list. Books the user has reviewed are left out, and the best rated books fill the list when too few books match an interest.

## Limitations

- The catalog is what Open Library's readers had when the script last ran, and grows only when it runs again and its new books are reviewed. A user can't add a book that's missing. If that turns out to matter, users will suggest books, which a moderator adds.
- Some books are in a neighbouring area, e.g. a book on data structures in C, found by C, C++ and Data structures, is a languages book. A list of areas to override in the script can fix the ones that matter.
- Topics such as Rust, TypeScript or Redis have few books, since Open Library's readers have read few of them.
- The covers come straight from Open Library's cover service, so a page with covers asks it for them.
- The averages of the reviews are counted on every request. With a catalog of about 2,000 books that's fast; if the list becomes slow, the averages will be kept in the `book` table and updated with each review.
- The recommendations know only the user's interests. Books liked by readers with similar reviews can join them once there are enough reviews to compare.
