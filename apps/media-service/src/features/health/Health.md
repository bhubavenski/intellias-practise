# Health

[← media-service](../../../Readme.md)

Tells whether media-service can serve requests, by running `select 1` on its database. Kubernetes asks it before it sends the Pod any request. `GET /live` answers `204` without the database, and Kubernetes restarts the Pod when it stops answering: a check of the database there would restart every Pod while the database is down. The gateway sends both routes to core-service, not here, so they are in no contract.

## Limitations

- MinIO isn't checked: while it's down, uploads and images fail and `GET /health` still answers `204`. The service checks MinIO only when it starts. A check of the bucket can be added if MinIO turns out to go down on its own.
- The database pool has no connection timeout, so a database host that drops the packets, instead of refusing them, keeps the request open until the operating system gives up. The caller's own timeout ends the check sooner. A `connectionTimeoutMillis` on the pool in [db.ts](../../db/db.ts) would end it on the service's side.
