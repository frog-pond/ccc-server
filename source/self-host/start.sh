#!/bin/sh
# Serves the Worker with workerd, keeping its Durable Objects in /data.
set -e

# workerd will not start when a secret its config names is unset. An empty one
# reads as unset to the Worker, and a value in .env still replaces it.
export GOOGLE_CALENDAR_API_KEY="${GOOGLE_CALENDAR_API_KEY-}"
export SENTRY_CLIENT_SECRET="${SENTRY_CLIENT_SECRET-}"
export TELEGRAM_BOT_TOKEN="${TELEGRAM_BOT_TOKEN-}"
export TELEGRAM_CHAT_ID="${TELEGRAM_CHAT_ID-}"
export TELEGRAM_TOPIC_ID="${TELEGRAM_TOPIC_ID-}"

# "*" would also ask for IPv6, and workerd exits where the machine has none
set -- serve /app/wrangler.json --data-dir /data --socket-addr "http=0.0.0.0:${PORT:-80}"
if [ -f /app/.env ]; then
	set -- "$@" --env-file /app/.env
fi
exec workerd "$@"
