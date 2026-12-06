#!/bin/bash
# Installs the GitHub Actions runner on the webhost VM for the user runner, who may run Docker,
# kind and kubectl against the app's cluster. It doesn't register the runner with GitHub: that
# needs a registration token from the repo. Runs as root; each step can run again.
set -euo pipefail

RUNNER_VERSION=2.338.2
RUNNER_DIR=/opt/actions-runner
CLUSTER=app-1-cluster

if ! id runner >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash --groups docker runner
fi

if [ ! -x "$RUNNER_DIR/config.sh" ]; then
  archive=actions-runner-linux-x64-$RUNNER_VERSION.tar.gz
  curl -fsSLo "/tmp/$archive" "https://github.com/actions/runner/releases/download/v$RUNNER_VERSION/$archive"
  # The release notes carry each archive's checksum between <!-- BEGIN SHA linux-x64 --> markers
  checksum=$(curl -fsSL "https://api.github.com/repos/actions/runner/releases/tags/v$RUNNER_VERSION" \
    | jq -r .body | sed -n 's/.*BEGIN SHA linux-x64 -->\([0-9a-f]\{64\}\)<.*/\1/p')
  echo "$checksum  /tmp/$archive" | sha256sum --check
  install -d -o runner -g runner "$RUNNER_DIR"
  tar -xzf "/tmp/$archive" -C "$RUNNER_DIR"
  chown -R runner:runner "$RUNNER_DIR"
  "$RUNNER_DIR/bin/installdependencies.sh"
  rm "/tmp/$archive"
fi

install -d -o runner -g runner -m 0700 /home/runner/.kube
kind get kubeconfig --name "$CLUSTER" > /home/runner/.kube/config
chown runner:runner /home/runner/.kube/config
chmod 0600 /home/runner/.kube/config
