# Tag

[← Features](../Features.md)

The shared catalog of tags that users' interests pick from. Its route is in the contract, [packages/openapi/openapi.yaml](../../../../../packages/openapi/openapi.yaml), and other modules use it through [index.ts](./index.ts).

Names that are equal once trimmed, lowercased and with their runs of whitespace collapsed are one tag: the database computes that form in the `normalizedName` column, which is unique. A tag keeps its name as it was first written.

## Limitations

- A tag that no user has any more stays in the catalog, where the search suggests it to others. Unused tags will be cleaned up if they turn into spam.
- Any user's new tag shows in everyone's suggestions, without moderation. That's acceptable while the community is small.
- The search keeps accents: "Godel" finds "Gödel" only when the two are close enough. `unaccent` can be added when that matters.
- The search has no rate limit of its own; the frontend waits for a pause in the typing before it asks. A limit will come if the load becomes a problem.
