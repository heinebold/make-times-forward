# Make Times Forward – Agent Notes

Make Times Forward: display the (linear) schedule of an event. A pure
browser PWA — no backend, localStorage is the persistence, fully
offline-capable once loaded.

## Commands

```sh
pnpm typecheck && pnpm lint && pnpm test && pnpm build   # the full gate
pnpm e2e   # Playwright vs the compose container; NOT part of the gate (needs Docker)
```

CI (`.github/workflows/ci.yml`): gate + e2e on push to main and PRs;
on main, release → image – docs/chore-only pushes releases nothing.
The release verdict splits into two workflows: `release-preview.yml`
re-analyzes the merge ref on every PR push, `release-refresh.yml`
re-anchors all open PRs after every release (gated on the completing
CI run – GITHUB_TOKEN tag pushes fire no events) – the verdict lands
as one exclusive label (`release: major/minor/patch/none`; fork PRs
only via the refresh). All whys are commented in the workflows
themselves.

## Ground rules

- Conventional commits – a release is whatever semantic-release cuts
  from them (see `release.config.mjs`).
- Comments: load-bearing "why" only; never restate the adjacent code.
- `workbox-window` is imported directly – it must stay an explicit
  dependency even though vite-plugin-pwa also pulls it.

## Architecture

- What the code does not say: real prod = the released Docker image
  (`ghcr.io/heinebold/make-times-forward`), run by
  `heinebold/strato-infra` on the VPS – the front line (TLS, auth,
  probes) lives there, never in this repo.
- `server/index.mjs` is the image's runtime: a zero-dependency static
  server for `dist/` with SPA fallback (history-mode routing) and
  `/api/health` carrying the baked-in `APP_VERSION`. Its owning unit
  suite is `server/index.spec.mjs` (fixture tree, no socket). Keep it
  dependency-free – alpine + one node binary is the point.
- All state is client-side (localStorage); the container carries no
  volumes and needs no environment beyond the version build-arg.
- Served at the domain root (`base: "/"`); the PWA manifest id and SW
  precache derive from that.

## Testing

- Unit suites own the mechanisms (stores, model, composables, static
  server); the Playwright suite owns what only a browser in front of
  the real image sees (routes through the SPA fallback, imports,
  settings persistence). e2e run via `scripts/e2e.mjs` against the
  compose-run container (`127.0.0.1:4644` – a secure context, so the
  service worker works); the explicit image build inside it is what
  catches Dockerfile breakage on PRs.
- Router routes are extensionless on purpose: the static server falls
  back to `index.html` for them, but a path with an extension must
  resolve to a real file (404 otherwise) – serving HTML for a dead
  hashed chunk would poison the SW caches.

## Dead ends – do not resurrect

- Apache subdirectory deployment (`base: /make-times-forward/`,
  `.htaccess`, `VITE_SERVER_SUPPORTS_HISTORY`, hash-mode router,
  `build:apache`): dropped with the container migration. If the app
  ever needs a subdirectory again, parameterize `base` – do not
  resurrect the dual-mode router.
- In-repo proxy/caddy/env-file stacks: the front line is infra's.
  Basic auth lives in the app's `strato-infra` group_vars; PWA
  identity assets (pwa/manifest.webmanifest, pwa/*.png, favicon)
  must stay fetchable without credentials there – Android WebAPK
  minting has no session; auth-gating them mints grey launcher icons.

## Gotchas

- `pnpm e2e` owns the compose project `mtf-e2e` and always tears it
  down; a crashed run is healed by its own pre-clean.
- The vitest include lives in `vite.config.ts` and covers
  `src/**` plus `server/**/*.spec.mjs` – new spec locations must be
  added there.
- Toolchain pins move together: `mise.toml`, `package.json`
  (`engines`, `packageManager`), CI's `node-version`, and the
  Dockerfile build stage (node 26 / pnpm 12.2.1).
