# Copilot Instructions for ccc-server

## Project Overview

- **Purpose:** the caching server behind the St. Olaf (All About Olaf) and Carleton (CARLS) apps. It reads each college's menus, calendars, news, orgs and jobs, and answers them in the shapes the apps expect.
- **Architecture:** a Cloudflare Worker with Durable Objects.
  - `workers/`: routes (`src/campuses.ts` has each campus's table), sources (`src/sources/`), Durable Objects and tests. Read `workers/README.md` first.
  - `source/`: code the Worker imports that does not fetch, mostly turning an upstream page or feed into a response (`*-shape.ts`), with its tests.
  - `source/dev/`: runs the Worker locally. `source/self-host/`: the image that runs it away from Cloudflare.
- **Old addresses:** builds of the apps already in use ask for `/v1/...` on `stolaf.` and `carleton.api.frogpond.tech`. `workers/src/legacy.ts` answers those; `workers/test/legacy-routes.ts` lists the ones that must keep working.

## Developer Workflows

- **Install:** `npm ci` at the repo root covers both packages.
- **Run:** `mise run dev` serves both campuses on port 8787.
- **Check `source/`:** `mise run check` (Prettier, ESLint, `node:test`, `tsc`).
- **Check `workers/`:** in `workers/`, `npm run typecheck`, `npm test` (Vitest, inside workerd) and `npm run build`.
- **Self-hosted image:** `docker build -f source/self-host/Dockerfile -t ccc-workerd .`, then `scripts/smoke-test-workerd.sh ccc-workerd`.

## Conventions

- Strict TypeScript, ES modules, imports with their `.ts` extension.
- Write a failing test first. Tests in `source/` sit beside the code (`*.test.ts`); the Worker's are in `workers/test/`. Tests do not read the colleges' sites; use a saved fixture.
- To add a route: declare its source in `workers/src/sources/`, import it from `src/worker.ts`, add the route to the campus's table and describe it in `workers/README.md`.
- A package that `source/` imports for the Worker has to be declared in `workers/package.json` too, because Cloudflare installs only that workspace.
- A new binding in `wrangler.jsonc` also has to be considered in `source/self-host/config.ts`.
