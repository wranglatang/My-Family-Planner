#!/usr/bin/env bash
# Reproduce the real Unraid failure: a 99:100 directory with the image's default user.
set -euo pipefail
image=${1:?Pass a container image}
container="my-family-permission-check-${RANDOM}-$$"
directory=$(mktemp -d)
cleanup() {
  docker rm -f "$container" >/dev/null 2>&1 || true
  sudo rm -rf "$directory"
}
trap cleanup EXIT
sudo chown 99:100 "$directory"
sudo chmod 755 "$directory"
docker run -d --name "$container" --mount "type=bind,source=$directory,target=/data" \
  --cap-drop=ALL --security-opt=no-new-privileges:true -e SEED_DEMO=false "$image" >/dev/null
status=$(timeout 30 docker wait "$container")
[[ "$status" == 1 ]]
logs=$(docker logs "$container" 2>&1)
printf '%s\n' "$logs"
grep -q 'My Family cannot open its database' <<< "$logs"
grep -q 'UID 1000 / GID 1000' <<< "$logs"
grep -q -- '--user=99:100' <<< "$logs"
# Starting with a matching runtime user fixes the same mount, without changing permissions.
CHECK_BIND_DIR="$directory" CHECK_USER=99:100 bash scripts/check-container.sh "$image"
echo 'Wrong-user failure and matching-user recovery checks passed.'
