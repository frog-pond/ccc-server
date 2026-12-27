#!/bin/bash

# Checks the self-hosted Worker's image: smoke-test-workerd.sh <image>
#
# The routes are asked on a network with no way out, so no college's site is
# read: a route that needs one is a 502. One live read of our own stolaf.dev
# then shows that the image can reach the internet, and that what it stores
# outlives the container. Linux only: it reaches containers by their address.
set -e -o pipefail

IMAGE="${1:?usage: smoke-test-workerd.sh <image>}"
NAME="ccc-workerd-smoke-$$"
HOURS=/edu.stolaf/spaces/hours

cleanup() {
	docker rm -f "$NAME" >/dev/null 2>&1 || true
	docker volume rm "$NAME" >/dev/null 2>&1 || true
	docker network rm "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

fail() {
	echo "FAILED: $1"
	docker logs "$NAME" 2>&1 | tail -n 40
	exit 1
}

# start <network>: a new container on the same volume, waited for by its own healthcheck
start() {
	docker run -d --name "$NAME" --network "$1" -v "$NAME:/data" --health-interval 1s "$IMAGE" >/dev/null
	for _ in $(seq 60); do
		if [[ $(docker inspect -f '{{.State.Health.Status}}' "$NAME") == healthy ]]; then
			ADDRESS=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$NAME")
			return
		fi
		sleep 0.5
	done
	fail 'the container never became healthy'
}

# stop: SIGTERM has to end it cleanly, not Docker's SIGKILL
stop() {
	docker stop -t 20 "$NAME" >/dev/null
	local code
	code=$(docker inspect -f '{{.State.ExitCode}}' "$NAME")
	[[ $code == 0 ]] || fail "it exited with $code when stopped"
	docker rm "$NAME" >/dev/null
}

# status <host> <path>
status() {
	curl -s --noproxy '*' -m 30 -o /dev/null -w '%{http_code}' -H "Host: $1" "http://$ADDRESS$2" || true
}

docker volume create "$NAME" >/dev/null
docker network create --internal "$NAME" >/dev/null

echo 'every route answers, with no way out to the internet'
start "$NAME"
count=0
for campus in stolaf carleton; do
	host="$campus.api.frogpond.tech"
	pong=$(curl -s --noproxy '*' -m 10 -H "Host: $host" "http://$ADDRESS/ping")
	[[ $pong == pong ]] || fail "$host/ping answered '$pong'"

	routes=$(curl -s --noproxy '*' -m 10 -H "Host: $host" "http://$ADDRESS/v1/routes" | jq -r '.[].path')
	for route in $routes; do
		# a route's other parameters name things that may not exist
		path=${route/:cafeId/261}
		[[ $path == *:* ]] && continue
		code=$(status "$host" "$path")
		case $code in
			200 | 307 | 502) ;;
			# needs a query
			400) [[ $path == /v1/streams/search ]] || fail "$host$path answered 400" ;;
			*) fail "$host$path answered $code" ;;
		esac
		count=$((count + 1))
	done
done
# an empty listing must not pass
[[ $count -gt 100 ]] || fail "only $count routes were listed"
echo "$count routes answered"
stop

# the sources that failed above are due another try, which must not reach the colleges
docker volume rm "$NAME" >/dev/null
docker volume create "$NAME" >/dev/null

echo 'a live read'
start bridge
# a failed read is not tried again for thirty seconds
for _ in 1 2 3; do
	code=$(status localhost "$HOURS")
	[[ $code == 200 ]] && break
	sleep 31
done
[[ $code == 200 ]] || fail "$HOURS answered $code"
stop

echo 'the stored answer, in a new container with no way out'
start "$NAME"
code=$(status localhost "$HOURS")
[[ $code == 200 ]] || fail "$HOURS answered $code from storage"
stop

echo 'passed'
