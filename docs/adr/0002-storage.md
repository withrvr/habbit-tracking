# ADR-002: IndexedDB behind a `Store` interface; SQLite on OPFS deferred

- Status: Accepted
- Date: 2026-12-07

## Context

All data stays in the browser (ADR-004). SQLite-WASM on OPFS was considered. The
data is small: 50 habits × 365 days is about 18,000 entries a year. The service
worker must read the data to write notification text (ADR-006).

## Decision

**IndexedDB**, through the tiny `idb` helper, behind a `Store` interface
(`getAll`, `put`, `delete`, `transaction`). Everything is loaded into memory at
start; every user action is one transaction. `navigator.storage.persist()` is
requested on first launch.

## Consequences

- No download cost; works in every browser and inside the service worker.
- Statistics are computed in JS (`src/domain/`), which is fast at this size.
- SQLite on OPFS stays possible: a lazy-loaded `SqliteOpfsStore` behind the same
  interface, without changing the backup format. Not before 1.0. Its WASM file is
  about 400 KB gzipped, and its fast mode needs a worker.
