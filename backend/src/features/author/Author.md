# Author

[← Features](../Features.md)

The shared catalog of authors that users follow, which comes from Open Library. Its route is in the contract, [openapi/openapi.yaml](../../../../openapi/openapi.yaml), and other modules use it through [index.ts](./index.ts).

An author keeps their key at Open Library, which is unique, and the title of their work with the most editions, so that the search can tell apart authors with the same name. Users pick authors from the catalog, and can't add any.

## Limitations

- The search keeps accents: "Godel" finds "Gödel" only when the two are close enough. `unaccent` can be added when that matters.
- The search has no rate limit of its own; the frontend waits for a pause in the typing before it asks. A limit will come if the load becomes a problem.
