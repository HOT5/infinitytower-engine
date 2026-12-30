# Recipe registry evidence and idle capability matrix

[Exact type index](registry-types.md) · [ADR 03](superpowers/specs/2026-12-30-feature-discovery-design.md) · [002 acceptance](../specs/002-feature-discovery/spec.md)

## Provenance and limits

The identification of `run-api-registry` is **provisional**. No exact skill or confirmed alias was found. The likely match read directly was `C:/Users/danii/orca/gtnh-recipe-browser/.claude/skills/gtnh-recipe-browser-api-run/SKILL.md`. It documents starting a read-only recipe browser HTTP API via npm run api and tools/api/server.ts, plus lookup, machine lists, structures, finder and chain routes. It supplies no execution model. No server was started.

Searched the skill directories under C:/Users/danii/{.claude,.agents,.codex}, repo-local skill paths under C:/Users/danii/orca and its workspaces including gtnh-recipe-browser, gtnh-nei, infinitytower and infinitytower-engine, the questbook-vault and questbook-tools locations and C:/Users/danii/greg-to-copy. Checked Orca's registered repositories and browser repository history by skill name. The Obsidian vault's lv_recipes.json covers 475 quests and their prerequisite scope. It cannot establish full registry coverage.

Direct evidence comes from C:/Users/danii/orca/gtnh-recipe-browser at 293a06c, local file `public/store/2.9.3-v7-r66b7302e6251.3fd6613bce43.json` and its data parts. To reproduce, use tools/shared-store/storeFiles.ts openStore with that directory and version. Iterate manifest.recipeShards in order, read each reader.part(logicalId).recipes once as in tools/api/loader.ts, group by recipeTypeId and apply the following tests. Close the reader. Compare sum to manifest.totals.recipes. No assets, recipe definitions or source game implementation enter this engine.

- src/lib/dataset/datasetSchema.ts defines PackedRecipeType, PackedIo, PackedRecipe and PackedSpecialRecord. A recipe type, machine list and NEI handler are different identifiers. src/lib/recipes/neiHandlerRegistry.ts describes browsing and catalyst-based lookup. A handler catalyst does not establish a job lease.
- The [type index](registry-types.md) maps **all 270 distinct type IDs and 365,986 rows** onto the table below. These five structural groups are our analytical classification. The source does not name these groups. The 92,210 special records and 665 multiblocks are distinct manifest totals outside the recipe count. No assumption that every listed record can run.

## Primary routes

Use the first matching row in order D, S, B, Z, P. Counts are observed. Every interface, schema, scheduling rule and idle interaction in the remaining columns is a proposal for original content. Schema names here are local shorthand for versioned capability references. Never select gameplay by external label alone.

| Route and measured predicate | TypeScript capability | Runtime schema v1 | Scheduler | Original interaction |
| --- | --- | --- | --- | --- |
| D · 543 with no outputs | ReferenceView or explicit Sink | reference with display facts, or separately authored sink with a defined effect | Exclude from producer graph. Only validated sinks may commit. | Inspect eligible lining materials before upgrading a kiln. |
| S · 269 remaining with no inputs | Source | site, cap, interval, gate, yields | Require a bounded rate and free space. Reject free transformation cycles. | Assign a dew trap to an exposed ledge and harvest periodically. |
| B · 149,051 with both sides and no gt block | Transform | selectors, units, station, authored duration | Resolve slots or pooled matches once, escrow, complete. | Pick a jig and queue folded reed filters. |
| Z · 14,409 with both sides and zero gt.voltage | Transform or explicit Supply | timed conversion or fuel, rate and burn duration | Require authored semantics. Zero voltage alone cannot establish free work or generation. | Allocate dried husks between kiln batches and a pressure turbine. |
| P · 201,714 with both sides and positive gt.voltage | Transform plus Demand | integer draw, duration, eligible tiers | Admit compatible instances and advance funded ticks only. | Share generator capacity between winding and polishing lines. |

Unknown signs or invalid fields require review. The type index gives the join from every ID to these capabilities, schemas, scheduling needs and examples. A shaped label can motivate an optional slot-pattern validator. It does not force a grid UI. Novel physical or informational semantics require explicit review before authoring an equivalent capability.

## Orthogonal modifiers

These counts overlap. A row is counted once per predicate. Apply all applicable modifiers together rather than multiplying recipe classes.

| Verified evidence or proposal | TypeScript capability and runtime schema | Scheduler and planner | Original idle interaction |
| --- | --- | --- | --- |
| 360,671 rows with an item input | Stock, item ID and whole units | Escrow only consumed lines | Reserve plates for a long press run. |
| 91,488 with fluid on either side | Tank, fluid ID and millifluid quanta | Lock input volume and destination capacity | Divert condensate to cooling. |
| 51,476 with oreDict or itemGroup input | Selector, typed tag and pinned member | Choose deterministic eligible stock per line | Prefer locally abundant fibers. |
| 78,779 with zero-amount input. recipePresentation.ts ingredientTooltipNotes marks these non-consumed | Reusable, positive instance requirement and scope | Normalize to a predicate, never a zero debit. A reusable catalyst can be exclusively held. | A shaping die stays in a press. |
| 40,640 with a zero input whose goodsId contains integrated_circuit case-insensitively | ProgramGate, socket, program ID and access mode | ADR 03 missing and busy policy. Persistence and sharing are proposals. | Set a winding program once for repeated orders. |
| 25,266 with positive gt.circuitConflicts | Diagnostic, conflict count | Review ambiguous authoring. No implicit contention inference. | Flag two local programs with overlapping selectors. |
| 97,833 with multiple output slots | Transform, ordered output vector | Reserve space for all yields, commit once | Collect trim alongside finished windings. |
| 19,172 with output probability strictly between 0 and 1 | ChanceYield, integer numerator and denominator | Never promise uncertain yields. Reserve worst-case space, roll once in stable output order using a saved seeded stream, journal result and post-roll state with batch ID. | Occasionally recover a pristine lens while polishing. |
| 85,271 with positive gt.voltageTier | TierGate, bounded tier | Filter machine postings before scheduling | Reserve precision work for the upgraded bench. |
| 4,425 with gt.metadata key coil_heat, rendered by recipeMetadata.ts | HeatGate, integer threshold | Recheck at tick boundaries and pause below threshold | Run glazing during a kiln's hot period. |
| Proposed wear. No wear or durability key found by that substring search in gt.metadata | WearBudget, positive decrement and remaining uses | Exclusive lease and one completion debit | Service a polishing head after several runs. |
| Proposed process-specific state. A type label or opaque specialValue alone gives no transition rules | PressureCondition and module-owned state schema | Persist pressure, wake on threshold crossings, replay ordered updates | Alternate pumping and lamination to keep pressure stable. |

The browser's data shapes justify extensibility. They do not prove specific balance, physical behavior, cancellation policy or powered duration for the new game. Run synthetic fixtures against [ADR 02](scale.md) with no dependency on this external store.
