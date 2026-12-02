# Health

[← Features](../Features.md)

Tells whether the API can serve requests, by running `select 1` on the database. Its route is in the contract, [apps/core-service/openapi.yaml](../../../openapi.yaml).

## Limitations

- media-service isn't checked: while it's down, uploads and images fail and a post or a profile with a new image gets 503, but `GET /health` still answers `204`, since the rest of the API works. media-service answers a `GET /health` of its own.
- The database pool has no connection timeout, so a database host that drops the packets, instead of refusing them, keeps the request open until the operating system gives up. The caller's own timeout ends the check sooner. A `connectionTimeoutMillis` on the pool in [db.ts](../../db/db.ts) would end it on the API's side.
