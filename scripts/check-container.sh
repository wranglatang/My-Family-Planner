#!/usr/bin/env bash
set -euo pipefail
image=${1:?Pass a container image to test}
container="my-family-check-${RANDOM}-$$"
volume="${container}-data"
token="container-check-${RANDOM}-$$"

tidy() {
  docker rm -f "$container" >/dev/null 2>&1 || true
  if [[ -z "${CHECK_BIND_DIR:-}" ]]; then
    docker volume rm "$volume" >/dev/null 2>&1 || true
  fi
}
trap tidy EXIT
if [[ -n "${CHECK_BIND_DIR:-}" ]]; then
  mount=(--mount "type=bind,source=$CHECK_BIND_DIR,target=/data")
else
  docker volume create "$volume" >/dev/null
  mount=(--mount "type=volume,source=$volume,target=/data")
fi
user_args=()
if [[ -n "${CHECK_USER:-}" ]]; then user_args=(--user "$CHECK_USER"); fi

start() {
  docker run -d --name "$container" "${user_args[@]}" "${mount[@]}" \
    --cap-drop=ALL --security-opt=no-new-privileges:true \
    -e API_TOKEN="$token" \
    -p 127.0.0.1::3001 "$image" >/dev/null
  port=$(docker port "$container" 3001/tcp | head -n1 | awk -F: '{print $NF}')
  address="http://127.0.0.1:$port"
  for attempt in $(seq 1 45); do
    if curl --silent --fail "$address/api/health" >/dev/null; then return; fi
    sleep 1
  done
  docker logs "$container"
  echo 'Container failed to start.' >&2
  exit 1
}
start
curl --silent --show-error --fail "$address/" | grep -q '<div id="root">'
status=$(curl --silent -o /dev/null -w '%{http_code}' "$address/api/board")
[[ "$status" == 401 ]]
curl --silent --show-error --fail "$address/api/board" -H "Authorization: Bearer $token" | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["meals"] == [] and d["notes"] == []'
curl --silent --show-error --fail "$address/api/notes" \
  -H "Authorization: Bearer $token" -H 'Content-Type: application/json' \
  --data '{"title":"Survives an update","text":"Persistent family data","color":"sage"}' \
  | python3 -c 'import json,sys; assert json.load(sys.stdin)["id"]'
batch_id=$(curl --silent --show-error --fail "$address/api/freezer" \
  -H "Authorization: Bearer $token" -H 'Content-Type: application/json' \
  --data '{"title":"Whole pies","quantity":3,"servingsPerItem":2,"unit":"pie"}' \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["portions"]==6; print(d["id"])')
curl --silent --show-error --fail "$address/api/freezer/$batch_id/adjust" \
  -H "Authorization: Bearer $token" -H 'Content-Type: application/json' \
  --data '{"deltaItems":-1}' \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["quantity"]==2 and d["portions"]==4'
docker stop "$container" >/dev/null
docker rm "$container" >/dev/null
start
curl --silent --show-error --fail "$address/api/notes" -H "Authorization: Bearer $token" \
  | python3 -c 'import json,sys; notes=json.load(sys.stdin); assert len(notes)==1 and notes[0]["title"]=="Survives an update"'
curl --silent --show-error --fail "$address/api/freezer" -H "Authorization: Bearer $token" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin)[0]; assert d["unit"]=="pie" and d["quantity"]==2 and d["servingsPerItem"]==2 and d["portions"]==4'
curl --silent --show-error --fail "$address/api/health" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["ok"] and d["version"]'
echo 'Container startup, authentication, and persistence checks passed.'
