# ADR-003: GitHub Pages from `master`, hash routing, PWA

- Status: Accepted
- Date: 2026-12-07

## Context

The app is static and personal. It needs HTTPS (for the service worker and
notifications), no server, and no cost.

## Decision

- Host on **GitHub Pages**, built and deployed by a GitHub Actions workflow on
  every push to `master` (`actions/deploy-pages`). URL:
  `https://withrvr.github.io/habbit-tracking/`; Vite `base` and the manifest
  `scope` are `/habbit-tracking/`. A custom domain can be added later.
- **Hash routing** (`#/day/2026-12-07`), so deep links and reloads work without
  server rewrites.
- **Installable PWA**: manifest with icons and shortcuts, and our own service worker
  (`src/sw.ts`) that precaches every file. A ~40-line Vite plugin in
  `vite.config.ts` builds it and injects the precache list and cache version.

## Consequences

- Repository setting needed once: Settings → Pages → Source → GitHub Actions.
  Deploying from the `master` branch publishes the unbuilt root `index.html`,
  which loads `/src/main.tsx` and leaves the site blank.
- The Pages workflow needs `pages: write` so `actions/configure-pages` can read
  the site. `contents: read` alone fails with "Resource not accessible".
- Every merge to `master` is a release to the live site, so `master` is
  protected (ADR-008).
- GitHub Pages serves every file with a 10-minute HTTP cache. The service worker
  precaches with `cache: "reload"`, so it never stores a file from the previous
  release. Its cache version hashes the content of every file it stores.
- GitHub Pages cannot set custom headers (no COOP/COEP), which is one more
  reason for IndexedDB (ADR-002). The CSP is set with a `<meta>` tag (ADR-004).

## History

- 2026-12-07 (0.1.0): replaced `vite-plugin-pwa` with our own service worker and
  Vite plugin. `vite-plugin-pwa` pulls in `workbox-build`, which brought moderate
  `npm audit` findings (glob/minimatch) and many dependencies for a job that needs a
  file list and about 60 lines of worker code.
- 2026-12-29: the first Actions deploy failed because the build job could not
  read the Pages site, and Pages was later set to publish `master` `/`. The live
  site then served the source `index.html` and stayed blank. The workflow now
  grants Pages permission and checks that `dist/` is the production build.
- 2026-12-29: precaching skips the HTTP cache, and the cache version covers
  `index.html` and the files in `public/`. A test had shown an update staying on the
  old release and then opening blank.
