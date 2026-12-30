# ADR 01 · A fresh simulation core with compiled feature modules

Proposed for review · [Port sequence and evidence](migration.md) · [Capability matrix](capabilities.md) · [Catalog, orders and performance](scale.md)

Build a second pure engine beside the shipped one. Port the rules into trusted, statically linked TypeScript modules and compile declarative packs into immutable indexed catalogs. Keep the existing store and React contract. Ship no new content during parity work. The first experiment runs only in tests.

| Option | Value here | Cost and decision |
| --- | --- | --- |
| Extend current data tables | Already covers sources, recipes and gates with validateSteamContent | MachineId and command unions, direct veinContent access in furnaceSmeltables, recipe scans and hand-maintained selector labels couple each new behavior to Steam. Keep the authoring model. |
| Fresh host, compiled modules and packs | One typed command boundary, isolated replay and versioned data indexes. New mechanics need a build, content needs only catalog compilation | Requires parallel fixtures and a compatibility codec. Choose this to preserve behavior and support large catalogs. |
| Download executable extensions | Independent releases | Browser code can access storage and clocks. Sandboxing, resource limits, trust and archived code for replay exceed MVP needs. Exclude runtime scripts, eval and remote imports. |

## Boundaries

Proposed files follow the existing dependency direction. Arrows below show data flow.

```mermaid
flowchart TD
  A[Content packs] --> B[Build compiler and validator]
  B --> C[Catalog manifest and local shards]
  D[Built-in module list] --> E[Frozen registry]
  C --> E
  F[React screens] --> G[Store adapter]
  G --> H[Pure host]
  E --> H
  H --> I[Steam + Legacy + Vein ports]
  H --> J[Optional orders and machine modules]
  I --> K[Validated atomic state commit]
  J --> K
  K --> G
  G --> L[Save adapter and snapshots]
  G --> M[Selectors]
  M --> F
```

- **Core** owns registration, typed dispatch, ordered simulation, seeded stream plumbing, transaction validation and snapshot contracts. No React, storage, wall clock, feature IDs or catalog scans. Use src/lib/decimal.ts and port src/engine/rng.ts unchanged. The state adapter supplies integer time, input sequence, loaded immutable definitions and storage. UI reads projections only.
- **Modules** own private serializable slices, commands, migrations and pure selectors. Stock alone mutates inventory through checked debit/credit/reserve operations. Steam owns its existing utility allocation and proof logic. Vein owns field and equipment. Legacy owns migrated power. Other modules submit typed intents to owners within a transaction. No arbitrary writes, global listeners or recursive dispatch. A rejected action retains already settled time where the old command does. A failed invariant discards the whole draft.
- **Graph** (left requires right) is steam → stock, legacy → steam, vein → stock, steam-vein bridge → steam + vein, orders → stock + production, press → production. Production requires stock. Steam, bridge, Vein and Legacy compatibility code ship together. Legacy runs only on eligible enabled profiles. Future integrations are separate bridge modules. The host knows none of these names.

## Registration contract

1. A build list in src/engine/next/builtins.ts assembles typed descriptors. Each provides id, release SemVer, host API range, integer stateVersion, required and optional version ranges, pack requirements, command schemas, phase handlers, init, migrateOne, validate and project. A mapped union derives commands from the list. Only trusted builds add handlers. Pack data selects validated registered kinds.
2. Resolve one version per ID. Missing requirements, incompatible installed providers, cycles including present optional edges, duplicate handlers and unknown phases fail before loading saves. Absent optional providers omit their bridge and references. Topologically sort ready peers by ASCII ID, freeze registrations, then initialize or migrate in order. Shutdown occurs between committed inputs after saving. No live unload.
3. Persist stable lowercase IDs such as steam:item/wood and fen:recipe/fire-shale. Reserve namespaces by manifest, reject duplicate paths and dangerous keys, and require explicit dependencies for foreign references. A bijective table maps historic keys by kind, including counters and nested batch fields. Keep unknown passive keys opaque. Renames need versioned aliases and fixture tests. Never save numeric shard offsets. Record exact module releases, schemas and catalog digest separately from the outer save version. Any rule or ordering change requires a replay compatibility decision.
4. On load validate before advancing. On each command validate kind, payload, sequence and time. Settle due time first except the ported clock-free commands. For each tick run ordered phases for due work, utility allocation and machine work, legacy, then optional systems. Preserve intra-phase Steam ordering and immediate fact changes. Resolve equal priorities by declared dependency order then stable instance ID. Use the same reducer for offline and online. Save RNG per domain, retaining original Steam, Vein and Legacy streams. Return transitions and summaries once per dispatch. No implicit rewards from projections or registration.

## Compatibility policy

Keep mandatory compatibility modules installed. Missing required code, future schemas, unresolved active jobs or incompatible catalogs open protected recovery with raw export. Never seed over them. For an optional module disabled deliberately, first settle to the disable boundary, drain or explicitly cancel jobs and dependents, release reservations and verify no live references. Save opaque payload, version, RNG and pause boundary. Freeze owned balances and IDs against spending. Unexpected absence is safe only when the saved dependency and ownership index proves isolation. Otherwise require restoration. On return resolve dependencies, migrate a copy one schema step at a time, validate references and resume at current committed time with no absent-period earnings. Keep the previous generation on failure. Test absent → save → return, failed upgrade and duplicate enable.

**Review gate.** The scale requirement adds a build compiler, paged reads and a persistent order executor to the target architecture. Introduce each when its first consumer lands. The [first proof](migration.md) uses tiny resident data and no production switch.
