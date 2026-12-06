#!/bin/bash
# Checks the client's address that the gateway passes to the services in X-Forwarded-For, with the
# CF_CONNECTING_IP_TRUSTED_FROM of Compose and of Kubernetes. It runs the gateway's template in the
# nginx image of compose.yaml, in front of a fake service that answers with the X-Forwarded-For it
# got, and sends the requests from a client container on the same network. Needs only Docker.
set -euo pipefail

cd "$(dirname "$0")/.."

# tr drops the carriage returns of a checkout on Windows
image=$(tr -d '\r' < ../docker/compose.yaml | sed -n '/^  gateway:/,/image:/s/^ *image: *//p')
compose_trusted=$(tr -d '\r' < ../docker/compose.yaml |
  sed -n 's/^ *CF_CONNECTING_IP_TRUSTED_FROM: *//p')
kube_trusted=$(tr -d '\r' < ../kube/config.prod.yaml |
  sed -n "s/.*name: CF_CONNECTING_IP_TRUSTED_FROM, value: '\([^']*\)'.*/\1/p")
network=gateway-test-$$
gateway=$network-gateway
service=$network-service
client=$network-client
failures=0

cleanup() {
  docker rm -f "$gateway" "$service" "$client" > /dev/null 2>&1 || true
  docker network rm "$network" > /dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create "$network" > /dev/null
# The fake answers for the services on 3000 and for the frontend on 5173
docker run -d --name "$service" --network "$network" --network-alias fake "$image" sh -c '
  printf "server { listen 3000; listen 5173; location / { return 200 \"\$http_x_forwarded_for\"; } }" \
    > /etc/nginx/conf.d/default.conf && exec nginx -g "daemon off;"' > /dev/null
docker run -d --name "$client" --network "$network" "$image" sleep 600 > /dev/null
client_address=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' \
  "$client")

start_gateway() {
  docker rm -f "$gateway" > /dev/null 2>&1 || true
  docker create --name "$gateway" --network "$network" --network-alias gateway \
    -e NGINX_ENTRYPOINT_LOCAL_RESOLVERS=true -e NGINX_ENVSUBST_TEMPLATE_DIR=/tmp \
    -e CORE_SERVICE_HOST=fake -e MEDIA_SERVICE_HOST=fake -e CATALOG_SERVICE_HOST=fake \
    -e FRONTEND_HOST=fake -e CF_CONNECTING_IP_TRUSTED_FROM="$1" "$image" > /dev/null
  # Copied rather than mounted, so that the test runs the same from Git Bash on Windows
  docker cp default.conf.template "$gateway:/tmp/default.conf.template" > /dev/null
  docker start "$gateway" > /dev/null
  for _ in $(seq 1 40); do
    docker exec "$client" wget -qO /dev/null http://gateway:3000/api/health 2> /dev/null && return
    sleep 0.25
  done
  echo "The gateway didn't start with CF_CONNECTING_IP_TRUSTED_FROM=$1:" >&2
  docker logs "$gateway" >&2
  exit 1
}

# expect_address <test name> <expected address> <path> [header ...]
expect_address() {
  local name=$1 expected=$2 path=$3
  shift 3
  local headers=()
  for header in "$@"; do
    headers+=(--header "$header")
  done
  local actual
  actual=$(docker exec "$client" wget -qO- "${headers[@]}" "http://gateway:3000$path")
  if [ "$actual" = "$expected" ]; then
    echo "  ✓ $name"
  else
    echo "  ✗ $name: expected $expected, got ${actual:-nothing}"
    failures=$((failures + 1))
  fi
}

echo "In Compose (CF_CONNECTING_IP_TRUSTED_FROM=$compose_trusted)"
start_gateway "$compose_trusted"
expect_address 'passes the address that the request came from' "$client_address" /api/health
expect_address 'ignores CF-Connecting-IP from an address that it does not trust' \
  "$client_address" /api/health 'CF-Connecting-IP: 203.0.113.9'
expect_address 'replaces an X-Forwarded-For that the client sent' \
  "$client_address" /api/health 'X-Forwarded-For: 198.51.100.6'

echo "In Kubernetes (CF_CONNECTING_IP_TRUSTED_FROM=$kube_trusted)"
start_gateway "$kube_trusted"
expect_address "takes the visitor's address from CF-Connecting-IP" \
  203.0.113.9 /api/health 'CF-Connecting-IP: 203.0.113.9'
expect_address 'passes the address that the request came from without CF-Connecting-IP' \
  "$client_address" /api/health
expect_address 'takes CF-Connecting-IP over an X-Forwarded-For that the client sent' \
  203.0.113.9 /api/health 'CF-Connecting-IP: 203.0.113.9' 'X-Forwarded-For: 198.51.100.6'
expect_address "passes the visitor's address to the frontend too" \
  203.0.113.9 / 'CF-Connecting-IP: 203.0.113.9'

if [ "$failures" -gt 0 ]; then
  echo "$failures check(s) failed"
  exit 1
fi
