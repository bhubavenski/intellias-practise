#!/bin/bash
# Installs the webhost VM's timers: the nightly backup of the app's data to /srv/backups and the
# weekly cleanup of Docker's build cache. Runs as root; each step can run again.
set -euo pipefail

cd "$(dirname "$0")"

install -m 0755 backup-app.sh /usr/local/bin/backup-app
install -m 0644 webhost-backup.service webhost-backup.timer \
  webhost-docker-prune.service webhost-docker-prune.timer /etc/systemd/system/
install -d -o claude -g claude -m 0750 /srv/backups
systemctl daemon-reload
systemctl enable --now webhost-backup.timer webhost-docker-prune.timer
