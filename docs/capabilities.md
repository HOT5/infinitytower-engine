# Capability matrix

[Architecture](decision.md) · [Port ledger](migration.md) · [Orders and scale](scale.md)

P0 preserves current Steam behavior. P1 proves extension patterns in separate profiles. P2 and P3 are possible future releases needing their own specs. Each row describes a reusable contract and an original idle interaction. No combat or reproduction of another game's catalog.

| Capability | P0 port or boundary | Future extension and player decision |
| --- | --- | --- |
| Gathering and extraction | Forest fixed gains, Hand seeded drops, Mine gates | P1 source packs feed resolve(action, site, content, rng). Choose a quick low-yield seam or wait for a cooled tool. |
| Inventory and storage | Decimal balances, inventory search, names and unknown passive IDs | P1 typed bins, tanks and escrow. Reserve water for an order or free it for another line. |
| Crafting | Manual workbench, costs, durations, unlock facts | P1 declarative recipes and counted batches. Preview surplus before committing. |
| Processing | Furnace slots, fuels, refunds, firing and blockers | P1 press proof. P2 separate liquid inputs and byproducts, allowing a full waste tank to pause production. |
| Building | Install existing stations and respect limits | P2 assembly cards validate patterns and ports. Spend scarce casing on capacity or throughput. |
| Exploration and terrain | Seeded Vein cells, layers, movement and respawn | P2 queue surveys, uncover fogged districts and choose between short routes and richer strata. |
| Equipment | Pickaxe ownership and tier gates | P2 tool-effect records trade extraction speed against water use. |
| Farming and stewardship | Keep field gathering and friendly animal interactions unchanged | P2 garden module allocates condensate between reed beds and cooling. Harvest after powered growth ticks. |
| Progression and research | Visible quest objectives, proof counters, legacy research and win | P2 unlock survey techniques via sustained efficient production. Preserve completed facts. |
| Power and utilities | Reserve rates and allocate scarce power each tick | P2 voltage modules negotiate transformer throughput with explicit losses and visible starvation. |
| Automation and logistics | Machine repeat and stop | P1 order proof. P2 recursive fulfillment and routing with storage pressure and fair queues. |
| Environmental hazards | No new hazards | P3 data effects for silt, humidity and depletion in the ordered extraction pipeline. Divert power to filtration. |
| Networks and control | Keep current toggles | P3 threshold rules evaluated against last committed state. Resume pumping below a low mark and stop above a high mark. |
| Trade and construction projects | No MVP change | P3 optional local contracts sink surplus into district upgrades with deterministic milestones. |

## Add data without engine changes

After the generic source and workbench handlers land, add a fen pack depending on stock and steam. Declare fen:item/blue-shale and fen:item/filter-disc with names, units and search labels. Define fen:source/bank on the Mine surface gated by pickaxe tier 1, yielding one shale. Define fen:recipe/shape-disc at steam:station/workbench consuming three shale for one disc over two ticks. Emit the station allow-list and source grouping from linked records. Build and validate the pack, run a locked gather, three unlocked gathers, craft, reload and verify one disc. No new reducer, selector switch or hand-maintained station list. Use a fixture surface until presentation is approved. A new mechanic requires a module.

## Add behavior without core changes

Create src/engine/next/modules/garden with a manifest requiring stock and production, schema v1 for plots, crop ID, moisture and remaining ticks, and optional survey integration through a bridge. Register plant and harvest commands, a demand provider, a funded-work handler and a projection in the build list. Declare crops in a pack. Plant atomically spends seed. Each funded tick consumes a water quantum and decrements growth once. Pause on shortage. At maturity wait for a harvest command with output space. Survey presence can unlock a plot through a fact without changing growth arithmetic. Test absence, interrupted watering, offline maturity, duplicate harvest and v1 upgrade. No core edit. A new screen would be separate approved UI work.
