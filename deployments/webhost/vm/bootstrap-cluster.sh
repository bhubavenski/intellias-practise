#!/bin/bash
# Creates the kind cluster of intellias-practise on the webhost VM and starts the app in it, with the
# steps of the Kubernetes section in the repo's README. Runs as claude; each step can run again.
#   bootstrap-cluster.sh [repo folder]
set -euo pipefail

REPO_DIR=${1:-$HOME/intellias-practise}
SECRETS_DIR=$HOME/webhost-secrets
CLUSTER=app-1-cluster
METRICS_SERVER_URL=https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml

cd "$REPO_DIR"

step() { echo; echo "=== $(date +%T) $*"; }

step "Secrets in $SECRETS_DIR"
if [ ! -d "$SECRETS_DIR" ]; then
  install -d -m 0700 "$SECRETS_DIR"
  openssl rand -hex 32 > "$SECRETS_DIR/db-password.txt"
  openssl rand -hex 32 > "$SECRETS_DIR/storage-secret-key.txt"
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$SECRETS_DIR/jwt-private-key.pem"
  openssl pkey -in "$SECRETS_DIR/jwt-private-key.pem" -pubout -out "$SECRETS_DIR/jwt-public-key.pem"
  chmod 0600 "$SECRETS_DIR"/*
fi

step "Cluster $CLUSTER"
if ! kind get clusters | grep -qx "$CLUSTER"; then
  kind create cluster --config deployments/kube/kind-config.yaml
fi

step "metrics-server"
kubectl apply -f "$METRICS_SERVER_URL"
# kubectl apply puts back the args of components.yaml, so the flag is added after every apply
if ! kubectl get deployment metrics-server -n kube-system -o jsonpath='{.spec.template.spec.containers[0].args}' | grep -q kubelet-insecure-tls; then
  kubectl patch deployment metrics-server -n kube-system --type=json \
    -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
fi

step "Images"
docker build -f apps/core-service/Dockerfile --target production -t library-community-core-service:prod .
docker build -f apps/media-service/Dockerfile --target production -t library-community-media-service:prod .
docker build -f apps/catalog-service/Dockerfile --target production -t library-community-catalog-service:prod .
docker build -f apps/frontend/Dockerfile --target production -t library-community-frontend:prod .
docker build -t library-community-storage:dev deployments/docker/minio
kind load docker-image --name "$CLUSTER" \
  library-community-core-service:prod library-community-media-service:prod \
  library-community-catalog-service:prod library-community-frontend:prod library-community-storage:dev

step "Secret and gateway template"
kubectl create secret generic library-community-secrets \
  --from-file=db_password="$SECRETS_DIR/db-password.txt" \
  --from-file=jwt_private_key="$SECRETS_DIR/jwt-private-key.pem" \
  --from-file=jwt_public_key="$SECRETS_DIR/jwt-public-key.pem" \
  --from-file=storage_secret_key="$SECRETS_DIR/storage-secret-key.txt" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl create configmap gateway-template \
  --from-file=default.conf.template=deployments/gateway/default.conf.template \
  --dry-run=client -o yaml | kubectl apply -f -

step "Manifests"
# A finished Job doesn't run again, so the migrations of new images need the Jobs deleted first
kubectl delete job core-migrate media-migrate catalog-migrate --ignore-not-found
kubectl apply -f deployments/kube/config.prod.yaml
kubectl rollout restart deployment core-service media-service catalog-service frontend
kubectl wait --for=condition=complete job/core-migrate job/media-migrate job/catalog-migrate --timeout=15m
for deployment in core-service media-service catalog-service gateway frontend; do
  kubectl rollout status deployment "$deployment" --timeout=10m
done

step "Seeds: core-service first, since catalog-service's seed sends it the books' tags and copies"
kubectl exec deploy/core-service -- pnpm run db:seed
kubectl exec deploy/catalog-service -- pnpm run db:seed

step "Done"
kubectl get pods -o wide
