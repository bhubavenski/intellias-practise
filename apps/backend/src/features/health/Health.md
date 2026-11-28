# Health

[← Features](../Features.md)

Tells whether the API can serve requests, by running `select 1` on the database. Its route is in the contract, [packages/openapi/openapi.yaml](../../../../../packages/openapi/openapi.yaml).

## Limitations

- MinIO isn't checked: while it's down, uploads and images fail and `GET /health` still answers `204`. The API checks MinIO only when it starts. A check of the bucket can be added if MinIO turns out to go down on its own.
- The database pool has no connection timeout, so a database host that drops the packets, instead of refusing them, keeps the request open until the operating system gives up. The caller's own timeout ends the check sooner. A `connectionTimeoutMillis` on the pool in [db.ts](../../db/db.ts) would end it on the API's side.
