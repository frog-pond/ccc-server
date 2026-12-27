# ccc-server

cautious-computing-context: the caching server behind All About Olaf and CARLS, a
Cloudflare Worker (`workers/`)

## Getting Started

Prerequisites
- [mise](https://mise.jdx.dev), which installs the Node.js and npm versions in `.config/mise.toml`

Install

```sh
git clone https://github.com/frog-pond/ccc-server.git
cd ccc-server
mise install
npm ci
```

## Running the Server

### The Worker, locally

Production runs on the Cloudflare Worker in `workers/`. Run it on your machine
with:

```sh
mise run dev
```

It serves both campuses on port 8787, at `/edu.stolaf/v1/...` and
`/edu.carleton/v1/...`, on every address the machine has, IPv4 and IPv6, so a
phone on the same network can reach it. It advertises one `_ccc-server._tcp` service per
campus over mDNS (`ccc-server edu.stolaf (Gecko)`, TXT
`path=/edu.stolaf/v1/`), which a debug build of the app lists under Developer →
Server URL. Ctrl-C withdraws the adverts and stops the Worker. It refuses to
start if something already answers on port 8787.

Secrets go in `.dev.vars` (see `.dev.vars.example`). Only Carleton's KRLX
schedule needs one; without it that calendar answers 502 and everything else
works.

### The Worker, self-hosted

The Worker can also run away from Cloudflare, as a container that serves the same
bundle with [workerd](https://github.com/cloudflare/workerd). `docker-compose.yml`
runs it as the Worker's backup, behind nginx (`nginx/`), which holds the certificate
and is the only one of the two reachable from outside. On the backup's machine, with a
`.env` there (it may be empty), this starts it or moves it to the latest image:

```sh
docker compose pull
docker compose up -d --remove-orphans
docker compose restart proxy   # nginx looks the worker up only when it starts
```

Its store is its own, not a copy of Cloudflare's. A feed's history (`?before=`) starts
to fill in the first time that feed is asked for, so it is short or empty at first, and
a Google calendar's goes back only a year.

To run the image alone:

```sh
docker run -p 127.0.0.1:8080:80 -v ccc-workerd:/data ghcr.io/frog-pond/ccc-workerd:master
```

It speaks plain HTTP, so put a proxy in front of it to serve other machines. To give
it secrets, write them to `.env` first, then add `-v ./.env:/app/.env:ro`; Docker
makes a directory of a file that is not there.

CI publishes the image from each push to `master` that passes its smoke test, as
`master` and as `sha-<commit>`, which is the one to go back to. To build it here:

```sh
docker build -f source/self-host/Dockerfile -t ccc-workerd .
```

One container serves both campuses, by the campus prefix (`/edu.stolaf/v1/...`)
or by the `Host` a proxy passes on (`stolaf.api.frogpond.tech/v1/...`). Secrets
come from `.env` or the environment, and each is optional, as on Cloudflare. What
the Worker stores is kept in `/data`; run only one container on it at a time.

Its config is made from `wrangler.jsonc` when the image is built
(`source/self-host/config.ts`), and a field it does not know is an error, so a new
binding has to be considered here too. It differs from Cloudflare in that there is
no Workers Cache in front, so every request is answered from the Durable Objects;
a site that blocks the machine's address stays blocked; and workerd calls its
on-disk storage experimental.

`scripts/smoke-test-workerd.sh ccc-workerd` checks a built image (Linux only).

## Layout

- `workers/`: the Worker, its routes and its Durable Objects; `workers/README.md`
  describes each route.
- `source/`: what the Worker is built from that does not fetch, mostly turning a
  college's page or feed into what the apps are sent (`*-shape.ts`), with its tests.
- `source/dev/`: `mise run dev`.
- `source/self-host/`: the self-hosted image.

## Images

`GET /v1/images/<group>/<name>.webp` redirects to `img/<group>/<name>.webp` on the All About Olaf GitHub Pages site, which publishes the `images/` folder of [StoDevX/AAO-React-Native](https://github.com/StoDevX/AAO-React-Native). The groups are `contacts`, `news-sources`, `spaces`, `streaming` and `webcams`; any other group or file name is a 404.

## Testing

```sh
mise run check                # formatting, lint, tests and types of source/
npm test --workspace workers  # the Worker, inside workerd
```

One test reads a live Bon Appétit page, so that CI notices when its pages change shape.

## Schedule authoring contracts

AAO owns authoring validation and publishes normalized schedule objects, with
explicit exception lists and references intact. The server checks the published
containers and expands references in one traversal; missing references and cycles
fail expansion. It does not repeat service, date, timezone, or overlap validation.
Service contents and additive metadata pass through unchanged.
Defaults accept only inline policies or template names. Space break policies also
accept `normal`, `inherit`, and aliases to explicitly authored break entries. Local
templates replace global policies completely; aliases use their target's context.
The hours response includes every authored break policy; clients choose the
applicable key using the breaks calendar. The server does not select today's hours.