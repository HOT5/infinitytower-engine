# T002 and T003 evidence

The clean T001 branch at 04baf42 already included local main 594fe7e. The new proof branch keeps the reference unchanged. See [the independent reference commands](../../tests/reference/README.md) and [manifest](../../tests/reference/manifest.json). On 2026-12-31 the isolated pinned archive passed 56 baseline tests. Both separate Vitest capture runs matched the recorded SHA-256. No legacy checkout writes.

The pinned steamContent.resources and goals.map(goal => goal.id) supplied the initial keys in src/content/steam.json. Its sole gather uses the Forest source definition from src/content/steam.ts. The pinned Decimal wrapper and RNG use the same algorithms with a local RNG type. Vector values came from nextRng at steam-0 counters 0 and 1 and v21-fixture counter 7.

## Local verification

Use Node 24.14.0 from the engine root.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund --prefer-offline
npm.cmd test -- tests/parity/wood.test.ts
npm.cmd run ci
git diff --check 04baf42 HEAD
```

Rollup is pinned because the initial resolution lacked its Windows native package. ESLint 8 and some transitive packages emitted deprecation warnings. Before implementation both acceptance suites failed to load builtins and the vector passed. After implementation the targeted suite passed 3 tests. Local CI passed typecheck, lint, TypeScript build and all 11 tests. No hosted CI or scale run.

## Observations

Each new run starts from the clock and optional original string alone. The tests compare the entire projected object before and after each command plus its blocker, with both module orders, continuous and reloaded. Both sides produced wood 0 to 1 to 2 with null blockers. No differences in any inventory key, facts, counters, proof, cursor, remainder, paused power or RNG. Steam seeds steam-0 and steam-61000 stayed at counter 0. Mining retained v21-fixture at 7. The 1000 to 61000 ms gap gave no production. Coal 9, copper 7, archiveOre 2 and science 5 survived. Housing and worker fields remain in the original string only.

Legacy checks its own v30 envelope. The proof checks its own canonical JSON at the same clock, rebuilding immutable initial progress from the original and restoring the only changing balance. It rejects other clocks and noncanonical snapshots. This does not establish save interchange, general migration, elapsed settlement, quest progression, full registry lifecycle, durable storage, or deduplication. No later task was needed for R1. T004 starts the brace scenario. T005 and T006 remain open.
