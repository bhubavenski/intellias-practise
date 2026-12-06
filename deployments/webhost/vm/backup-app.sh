#!/bin/bash
# Saves the app's data from the kind cluster to /srv/backups: a dump of every PostgreSQL database
# and an archive of MinIO's files. Keeps the last KEEP_DAYS days. Runs as claude from
# webhost-backup.timer.
set -euo pipefail

BACKUP_DIR=/srv/backups
KEEP_DAYS=14
stamp=$(date +%Y-%m-%d_%H%M)

pg_dumpall_file="$BACKUP_DIR/db-$stamp.sql.gz"
kubectl exec db -- pg_dumpall -U postgres | gzip > "$pg_dumpall_file.part"
mv "$pg_dumpall_file.part" "$pg_dumpall_file"

storage_file="$BACKUP_DIR/storage-$stamp.tar.gz"
kubectl exec storage -- tar -C /data -cf - . | gzip > "$storage_file.part"
mv "$storage_file.part" "$storage_file"

find "$BACKUP_DIR" -name '*.gz' -mtime +"$KEEP_DAYS" -delete
ls -lh "$pg_dumpall_file" "$storage_file"
