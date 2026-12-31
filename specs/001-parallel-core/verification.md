# Spec 001 local proof, 2026-12-31

Branch proof/001-wood in C:/Users/danii/orca/workspaces/infinitytower-engine/t001-oracle. Starting point ac7cce1. T005 implementation 10a662945c2822a6ce183f8d5f602bc2f55ff417. Node 24.14.0 on Windows. [Checklist](tasks.md) and [earlier evidence](wood-parity.md).

## T005 recovery

The acceptance suite first failed loading the absent generation store. Five replay tests now pass. One private in-memory pointer commits the serialized profile and contiguous input sequence together. Sessions read detached snapshots. Reopening checks ordered module IDs and the fixture revision. An interrupted writer can reopen against the active generation. Sequence numbers are scoped to one store and already committed numbers cannot execute again. This assumes trusted in-process commands and snapshots.

| Checkpoint | Observed |
| --- | --- |
| Before generation switch at sequence 5 | Sequence 4 retained at 1000 ms, two wood escrowed, one cut tick left |
| After switch before acknowledgment | Sequence 5 retained at 3000 ms, one brace and one completion |
| Retry either interruption | One brace, zero wood and strips, empty escrow |
| Repeated input, same-time reload, retry of order ID | No extra spend or credit |
| Bulk, split and resumed with reversed registrations | Equal full state |
| Missing modules or changed pack revision | Open rejected, original generation remains available |
| Sequence gap, stale writer, backward or fractional time | Rejected without commit |

Review retained one serialized generation per active pointer rather than a log. The host contains no fixture handlers. Tests compose the pack separately so the base import graph can run without production files. No persistent storage, UI, network or ambient time enters simulation.

## T006 reference and differences

Follow the [archive setup](../../tests/reference/README.md) through npm ci. Copy tests/reference/idle.mjs from the engine into the scratch root as idle.test.mjs. Run there:

```powershell
node_modules/.bin/vitest.cmd run manual.test.ts hand-drops.test.ts legacy.test.ts idle.test.mjs
1..2 | ForEach-Object {
  node_modules/.bin/vitest.cmd run capture.test.mjs
  (Get-FileHash actual.json).Hash
}
```

58 passed plus one capture test twice. Both outputs matched 366e309d6854995ae86fe53b38d0d04d6fbd73419c2bb4cbb75c1e91d82a3c1b. Only git archive read the original repository. The scratch archive matched a second export of d56ee39cbd4a763731c5e3a43bf1690d21e5d01d. All 36 exported files in scratch matched the second extraction by SHA-256 after replay. No legacy workspace, player storage or fixture bytes were written by the engine.

| Shared behavior | Legacy and new observations |
| --- | --- |
| Fresh at 0 and mixed at 61000 ms | Wood 0, 1, 2 with null blockers. All mapped inventory, facts, counters, proof, RNG, legacy and time fields matched at each boundary. |
| Mixed import from 1000 ms | Coal 9, copper 7, archiveOre 2, science 5, paused mining v21-fixture counter 7. Original string preserved. No retroactive production. |
| Idle offsets 1000, 2000, 3000, 3000 ms | Only cursor changed. Zero remainder, two wood, Steam counters zero for steam-0 and steam-61000. |
| Same-time restart | Legacy v30 resumed unchanged. New in-memory generations retained mapped progress in their own format. |

No mismatch on supported checkpoints. Two calls at 1500 ms from zero gave legacy cursor/remainder pairs 1000/500 then 2000/0. The whole-second fixture rejects fractional advances. That boundary remains outside parity and blocks any timing decision for release. No legacy brace or generation-switch operation exists. The new path proves conservation and recovery independently. No cross-format interchange, complete offline migration or durable crash recovery is claimed.

## Local checks

```powershell
npm.cmd run ci
npm.cmd test -- tests/parity/wood.test.ts tests/orders/brace.test.ts tests/replay/restart.test.ts
node_modules/.bin/vite-node.cmd tests/replay/sample.ts
git diff --check ac7cce1 HEAD
git status -sb
```

Typecheck, lint, build and 19 tests passed. Targeted rerun passed 11. One local sample of 1000 independent fresh profiles after 100 warmups measured median 0.0672 ms and p95 0.0887 ms per two gathers, order, one-second advance, reopen and completion. Each produced one brace. This serial Node sample gives no browser or catalog-scale guarantee.

Physical removal check from the engine root:

```powershell
$base = New-Item -ItemType Directory (Join-Path $env:TEMP (New-Guid).Guid)
git archive -o "$base/base.tar" 10a6629 package.json package-lock.json tsconfig.json .eslintrc.json src tests/core tests/parity tests/reference/wood.json ':(exclude)src/content/press.json' ':(exclude)src/engine/next/orders.ts' ':(exclude)src/engine/next/production.ts' ':(exclude)src/engine/next/press.ts'
tar -xf "$base/base.tar" -C $base
Push-Location $base
npm.cmd ci --offline --ignore-scripts --no-audit --no-fund
npm.cmd run ci
Pop-Location
```

Base typecheck, lint, build and all 11 base tests passed with those files absent. R1 through R4 gate this headless proof. R5 remains a later release condition including the port ledger, benchmark matrix and rollback drill. No hosted CI or live switch occurred.
