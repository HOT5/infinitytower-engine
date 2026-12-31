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

## T004 fixture production and shared compatibility

On 2026-12-31 in C:/Users/danii/orca/workspaces/infinitytower-engine/t001-oracle, proof/001-wood moved from dbaef92 to implementation 8df7cf7. The initial brace test failed to load orders. The host now accepts registered commands and opt-in time advancement. Only withPress(builtins) installs production, press and order descriptors. The pack supplies a powered installed press and two unique single-output recipes. One serial order uses a counted chain with predecessor IDs, input amounts, revision, request ID, escrow and remaining ticks. Escrow is its only stock lock.

The scratch archive at $env:TEMP/wood-74d16c4d406c came from d56ee39cbd4a763731c5e3a43bf1690d21e5d01d. Follow the [reference setup](../../tests/reference/README.md) through copying wood.json, then run from the engine root with that scratch path in $s.

```powershell
Copy-Item tests/reference/idle.mjs "$s/idle.test.mjs"
Push-Location $s
node_modules/.bin/vitest.cmd run manual.test.ts hand-drops.test.ts legacy.test.ts capture.test.mjs
(Get-FileHash actual.json).Hash
node_modules/.bin/vitest.cmd run idle.test.mjs
Pop-Location
npm.cmd test -- tests/orders/brace.test.ts tests/parity/wood.test.ts
npm.cmd run ci
git diff --check dbaef92 HEAD
```

Legacy passed 57 tests plus one idle comparison. The capture hash remained 366E309D6854995AE86FE53B38D0D04D6FBD73419C2BB4CBB75C1E91D82A3C1B. Targeted tests passed 6/6. Local typecheck, lint, build, 14/14 tests and diff checks passed.

Shared results matched with and without the fixture composition for both gathers. At idle offsets 1000, 2000, 3000 and 3000 ms, legacy and composed profiles retained two wood and all other post-gather fields except cursor. Fresh cursors were 1000, 2000, 3000, 3000 and mixed cursors 62000, 63000, 64000, 64000. Remainder stayed zero. Seeds and counters remained as above. Legacy also resumed its final v30 envelope unchanged.

The legacy catalog has no fixture strip or brace. The following results test new conservation only.

| ms | Free wood / strip / brace | Escrow | Ticks left | Completed orders |
| --- | --- | --- | --- | --- |
| 0 after request | 0 / 0 / 0 | 2 wood | 2 | 0 |
| 1000 | 0 / 0 / 0 | 2 wood | 1 | 0 |
| 2000 | 0 / 0 / 0 | 1 strip | 1 | 0 |
| 3000 | 0 / 0 / 1 | empty | 0 | 1 |

Direct, split, reversed registration and JSON round trips at 0, 1000 and 3000 ms gave equal final state. Shortages, no power, missing installation, ambiguous or cyclic recipes and invalid amounts failed before spending. Scope is trusted in-memory snapshots and whole seconds only. No cross-format interchange, fractional timing decision, general offline accounting, scale evidence or durable recovery is claimed. T005 retains the generation store and failure matrix.
