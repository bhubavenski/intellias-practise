# Health

[← catalog-service](../../../Readme.md)

Tells whether catalog-service can serve requests, by running `select 1` on its database. Kubernetes asks it before it sends the Pod any request, and Compose before it starts the services that wait for catalog-service. `GET /live` answers `204` without the database, and Kubernetes restarts the Pod when it stops answering: a check of the database there would restart every Pod while the database is down. The gateway sends both routes to core-service, not here, so they are in no contract.

## Limitations

- core-service isn't checked: while it's down, saving a review of a reader that catalog-service hasn't copied yet and the recommendations answer `503`, and `GET /health` still answers `204`. The other routes don't need core-service.
- The database pool has no connection timeout, so a database host that drops the packets, instead of refusing them, keeps the request open until the operating system gives up. The caller's own timeout ends the check sooner. A `connectionTimeoutMillis` on the pool in [db.ts](../../db/db.ts) would end it on the service's side.
