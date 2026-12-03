# Author

[← catalog-service](../../../Readme.md)

The shared catalog of authors that users follow, which comes from Open Library. Its routes are in the contract, [apps/catalog-service/openapi.yaml](../../../openapi.yaml). core-service keeps a copy of the authors, with the catalog's ids, which the users follow.

An author keeps their key at Open Library, which is unique, and the title of their work with the most editions, so that the search can tell apart authors with the same name. Users pick authors from the catalog, and can't add any.

1. [Where the authors come from](#where-the-authors-come-from)
2. [Limitations](#limitations)

## Where the authors come from

```mermaid
flowchart LR
  ol[(Open Library's Subjects API)] -->|pnpm run db:fetch-authors| file["db/generated/open-library-authors.generated.json<br/>committed"]
  file -->|pnpm run db:seed| table[(author)]
```

[fetch-open-library-authors.script.ts](../../db/scripts/fetch-open-library-authors.script.ts) takes the 1000 works with the most editions in each of its subjects, the professional and study literature the community reads, and keeps each of their authors once. The file is committed, so every database gets the same authors without a request to Open Library, and a new run's diff shows the authors that changed. The [seeds](../../../Readme.md#seeds) load it.

## Limitations

- An author is in the catalog only when one of their works is among the most published of a subject in the script, so e.g. Martin Fowler isn't. More subjects, or more works per subject, would add more.
- The search keeps accents: "Godel" finds "Gödel" only when the two are close enough. `unaccent` can be added when that matters.
- The search has no rate limit of its own; the frontend waits for a pause in the typing before it asks. A limit will come if the load becomes a problem.
