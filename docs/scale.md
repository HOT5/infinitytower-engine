# ADR 02 · Compile definitions once and persist executable orders

[Core](decision.md) · [Capabilities](capabilities.md) · [Port plan](migration.md) · [Acceptance](../specs/001-parallel-core/spec.md)

## Catalog boundary

Author packs as data. Compile offline in two passes. First validate strict per-kind schemas, namespace ownership, unique IDs, dependency versions, canonical positive quantities, finite rates, tick durations, bounded patterns and explicit display metadata. Then link all references, expand tags in stable order, reject tag cycles, empty inputs, impossible tiers, incompatible ports, alias loops and unreachable required unlocks. Report pack, file, field and offending ID. Detect recipe strongly connected components and require a documented external seed or manual-only policy for recycling. Reject undeclared zero-cost productive loops. Retain validateSteamContent and the shipped gate fixtures as a compatibility check.

Emit a versioned manifest with compiler/schema versions, ordered pack lock, digest and per-shard checksums. Assign dense ordinals by sorted full ID per build. Encode packed adjacency lists for output → producers, input → consumers, tag → members and consumers, machine → recipes, tier → eligible machines and recipes. Include fluids and secondary yields. Intersect smallest postings first. Normalize localized search keys at build time with pinned normalization, prefix and trigram postings, stable ID ties and paginated 40-row results. Keep only the directory and hot pages resident. Resolve IDs through a paged dictionary. Cache bounded local shards with eviction, pin active definitions and prefetch the next page. Install complete verified local catalog generations atomically for offline play. Never mix revisions.

A worker reads shards and prepares immutable closures for the pure engine. Missing pages suspend execution before a transaction. No I/O inside simulation. A machine definition stores pattern, recipe class, capacity and rate. A placed instance stores its own stable ID, definition ID, configuration, queues, remaining work and buffers. Keep idle instances out of the ready queue. Active saves include referenced IDs and catalog revision, never full catalogs. Pin in-flight terms until completion or require an explicit migration. Missing historical terms block recovery.

## Assembly without a world editor

Represent a design as bounded integer layers (maximum 32 per axis), anchor, allowed quarter-turns, optional reflection, token predicates, shell minimum, tier rule and port counts by face, medium and direction. Compile each allowed transform to sorted relative offsets, rotated face normals, occupancy masks and port predicates. Reject overlapping mandatory slots, invalid anchors and impossible minima. Example mist press has a 3 × 2 × 3 shell with one controller, one front item inlet, one rear outlet, one side water inlet, one power connector and 13 casings of tier 2 or better. Match each slot once, require outward connections and compatible tiers, and derive capacity from the weakest allowed component. Reject mirrors unless declared. Revalidate on edits or tier changes only. A future workshop card previews layers, lists shortages, rotates, fills from stock and confirms one atomic build. Invalid edits pause work with escrow intact. Test every rotation, wrong face, missing casing, reused port and downgrade.

## Quantities and time

The source uses break_infinity.js ^2.0.0 only through src/lib/decimal.ts. Its floating mantissa can lose a unit at large magnitudes. Preserve legacy Decimal operations and order. Use the same wrapper for all gameplay math. For new orders accept canonical integer item units and millifluid units, integer power units per tick, positive integer durations and whole batches. No accumulated energy wallet. Allocate per-tick supply to eligible consumers and discard unused capacity. Keep fractional conversion residuals as bounded integer numerators with fixed denominators. Serialize Decimal strings, validate before parsing and reject nonfinite, negative or fractional discrete stock.

Initially bound every schedulable quantity, aggregate and intermediate to 10^12 quanta. Verify integer results against exact bounded arithmetic in tests and enforce reversible debit/credit and canonical round trips in production. Reject unsafe operations with a precision blocker, including transfers from huge legacy balances where a debit disappears. Never clamp existing wealth. Require an audited exact wrapper extension before lifting this limit. Use safe integer milliseconds, sequences and tick indices with overflow guards. A new job advances only on a fully funded tick.

## Planner and executor

1. **Quote** against a revisioned snapshot of free stock (on hand less reservations), tank and output capacity, unlocked recipes and available machine classes. Expand deficits backwards by output index. Consume hypothetical surplus once across siblings. Round batches up, track catalysts as locked reusable inputs, and bind guaranteed byproducts to explicit downstream edges. Random drops cannot satisfy a guarantee. Try pinned recipes first, then feasible candidates by shortages, estimated finish tick and ID. Expand tag choices in the same order. Undo tentative allocations on backtrack. Detect an ancestor demand cycle, try independent stock or another producer, otherwise report a seed shortage with path. Limit depth to 64, nodes to 10,000 and candidate visits to 50,000. Return a bounded diagnostic on exhaustion. No wall-time cutoff or promise of optimality.
2. **Accept** only a matching stock, machine and catalog revision. Recheck balances and commit the plan and initial reservations together. Reject stale or incomplete quotes with missing amounts, locked tiers or capacity reasons. Persist an acyclic graph of counted tasks, recipe revision, batches remaining, predecessor quantities, promises, chosen alternatives and order ID. Never reserve a future output as present stock. Reserve actual outputs for dependent tasks at completion. Use a unique request ID to deduplicate retries.
3. **Run** ready batches across compatible free instances. Round-robin orders per class with persisted cursor, oldest ready batch then instance ID. Rotate power priority at tick boundaries for interruptible work. Limit each order to one dispatch per round until peers have had a turn. Require input, catalyst and destination space for every product before moving a batch into escrow. Include tank space and byproducts. Blocked jobs hold no machine while waiting to start. Wake on relevant stock, capacity or machine changes. Pause mid-batch on power loss or invalid assembly. If output space disappears keep a sealed result pending delivery. Show queued, waiting with reason, running, paused, sealed, completed or cancelled, progress and estimated ticks at current supply.
4. **Commit** each batch once by order, node and batch ordinal. Atomically consume escrow, return catalysts, credit all outputs, release capacity, advance successor counters and mark completion. Persist per-node contiguous completion watermark plus out-of-order completions and in-flight IDs. Cancel releases unstarted reservations and promises, finishes already started batches to stock and preserves completed products. Replan only remaining demand after reconciling in-flight outputs. Persist queue positions, fairness cursors, escrow, remaining ticks, RNG, revision and time with balances. Retry from last whole generation after crash. Never regenerate the accepted graph on load.
5. **Replay** through the same scheduler. Use a due-event heap and resource wait lists. Skip intervals only to the next completion, demand change, exhaustion or fairness boundary with proven identical allocations. Fall back to ordered ticks for contention. Compare against a simple one-tick oracle at every checkpoint, including cancellation during outages and reload before delivery.

### Worked request

Order two dew regulators. Each needs two fins and one wick. One press batch spends three shale for three fins and one grit in four ticks. One loom batch spends two reeds and 100 millifluid units of water for two wicks in three ticks. A bench assembles one regulator in two ticks. Reserve six shale, two reeds and 100 water. With sufficient power and space the loom ends at tick 3 and the single press at ticks 4 and 8. The bench works from 4 to 6 and 8 to 10. The press limits throughput. Deliver two regulators, two surplus fins and two grit. With only one grit space, batch two waits until collection. With five shale the quote reports one missing. Reload at tick 5 must preserve one bench job and one press job without another debit.

## Benchmark contract

All figures below are proposed budgets, with no measurements yet. Baseline is a physical Intel N100 laptop, 8 GB RAM, integrated graphics, SSD, plugged in, Windows 11, pinned Chromium production build, one simulation worker and no network. Record exact browser, OS, CPU, commit, seed, catalog bytes and power mode. Use seed 4701, sorted IDs and deterministic fixtures. Cross each catalog with each load, including the empty profile.

| Catalog | Recipes | Multiblock designs | Single designs |
| --- | ---: | ---: | ---: |
| Proof | 3 | 0 | 3 |
| Medium | 30,000 | 175 | 750 |
| Required | 120,000 | 700 | 3,000 |
| Stress | 240,000 | 1,400 | 6,000 |

| Load | Placed | Running | Queued orders |
| --- | ---: | ---: | ---: |
| Empty | 0 | 0 | 0 |
| Typical | 500 | 100 | 50 |
| Required | 10,000 | 1,000 | 500 |
| Stress | 50,000 | 5,000 | 2,000 |

For medium and larger use ten packs, every fifth recipe cross-pack, every tenth with a byproduct, every twentieth with alternatives and tagged inputs, seeded recycling fixtures and 20% power contention. Scale proof by repeated instances. Exercise durations 1, 10 and 100 ticks, full buffers and simultaneous completions. Gate through required × required. Stress reports saturation and must fail safely.

| Metric | Proposed threshold |
| --- | --- |
| Cold launch to actionable view excluding catch-up, installed files, cleared app caches | p95 ≤ 2.5 s |
| Peak incremental renderer plus worker private memory over blank shell | ≤ 256 MiB |
| Search or filter to painted first page | p95 ≤ 50 ms warm, 150 ms cold |
| Plan including shard access | p95 ≤ 100 ms for 100 nodes, 750 ms for 1,000 |
| Scheduler excluding paint | p95 ≤ 5 ms per simulated second online |
| Eight-hour replay at 1 s ticks | p95 ≤ 2 s typical, 10 s required, legacy median below 500 ms |

Use 20 clean launches and replays, five warmups then 100 queries and plans per shape and 1,000 scheduler samples. Report nearest-rank p50/p95, maxima, allocation peaks and correctness digests. Capture performance marks, worker CPU traces, heap snapshots and process memory in separate profiling runs. Compare replay with 28,800 explicit ticks. Profile contention separately. A missed budget blocks scale rollout. Keep parity and reduce scope before introducing approximations.
