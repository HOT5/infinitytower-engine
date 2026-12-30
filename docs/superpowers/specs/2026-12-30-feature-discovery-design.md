# ADR 03 · Discoverable features and reusable transformations

Proposed for review · [002 scope and acceptance](../../../specs/002-feature-discovery/spec.md) · [Host](../../decision.md) · [Orders and budgets](../../scale.md)

**Yes.** Separate TypeScript features can advertise their capabilities at runtime. Start with a generated list of compiled descriptors and a frozen registry. Let content authors combine reusable operations. A programming circuit controls eligibility and stays with its owner.

## What can ship when

| Delivery | Runtime behavior | Recommendation |
| --- | --- | --- |
| Compiled feature | Build enumerates explicit feature entry points into builtins.ts. Startup enumerates manifests and selects the profile graph. A bundled chunk can load on demand before simulation. | Default for behavior. Keeps the typed command union, audited code and offline replay. New code requires a release. |
| Separate data pack | A local installer stages data and indexes, links to installed capabilities and validates the whole candidate catalog before a restart. | Allow independent updates within known schemas once the installer exists. No scripts, arbitrary expressions or module paths. Initially ship packs with the build. |
| Late trusted executable | A future release manager could install an independently versioned, authenticated allowlisted module with an exact digest and offline archive. Activate only on restart after compatibility checks. | Defer. Requires a separate ADR revising ADR 01, distribution trust, revocation, rollback and a runtime-validated command envelope for unknown types. Same-process code has host privileges. |

Only reopen delivery policy if genuinely new behavior must ship independently of application releases. Recipe updates and runtime capability queries already fit the first two paths. No hot replacement, arbitrary filesystem scan or community executable loader.

## Feature contract

Proposed paths for a new feature, relative to the engine repository

- `src/engine/next/modules/laminator/manifest.ts` declares identity, dependencies, capabilities and schemas. `index.ts` exports a side-effect-free descriptor. `pressure.ts` implements a pure condition. `state.ts` owns calibration, validation, migration and projection if needed.
- `src/content/laminator/` contains the shipped pack manifest, machine, labels and recipe data. External data uses the same wire schema. `tests/features/laminator.test.ts` exercises both installed and missing providers.
- The build sorts reviewed module entry paths, emits literal imports in `src/engine/next/builtins.ts` and verifies the generated list in CI. Only entry paths inside the trusted source tree qualify. Feature imports point to shared contracts. Cross-feature reads go through declared capabilities.

Illustrative TypeScript only. The runtime decoder is the source of the validated type. Schema IDs resolve to concrete validators, including for JSON read from storage.

```ts
type Id = `${string}:${string}/${string}`
type Ref = { id: Id, major: number }
type Schema<T> = { ref: Ref, parse(raw: unknown): T }
type Gate = { ok: true } | { ok: false, code: Id, wakeOn: readonly Id[] }
type Condition<T> = {
  ref: Ref
  params: Schema<T>
  reads: readonly Id[]
  check(view: ReadonlyMachineView, params: T): Gate
}
type Selector = { item: Id } | { tag: Id }
type Amount = { medium: "item" | "fluid", key: Id, units: string }
type Transform = {
  template: Ref
  machine: Id
  ticks: number
  drawPerTick: string
  consume: readonly { medium: "item" | "fluid", match: Selector, units: string }[]
  require: readonly {
    match: Selector
    location: "stock" | "installed"
    mode: "shared" | "exclusive"
    program?: Id
    wear?: string
  }[]
  conditions: readonly { kind: Ref, params: unknown }[]
  produce: readonly Amount[]
}
```

TypeScript interfaces disappear at runtime. Emit actual descriptor values, field schemas and human-readable blocker metadata. Validate identifiers against ADR 01, reject extra fields, invalid selector unions, mixed-medium tags, unsafe quantities and unsupported schema majors. Require each reusable entry to bind one identifiable instance. Validate string quanta through the Decimal wrapper and ADR 02 bounds. Require positive ticks, nonnegative draw and at least one output. Only exclusive durable tools can declare positive wear. Immutable programming circuits omit wear.

Example manifest fields for the illustrative feature

| Field | Value |
| --- | --- |
| Feature, release, state schema | dawn:feature/laminator, 1.1.0, 1 |
| Host range, required providers | ^1.0.0, base:feature/production ^1.0.0 and base:feature/stock ^1.0.0 |
| Optional provider | survey:feature/sites ^1.0.0 via a separate bridge |
| Exports | dawn:condition/pressure major 1, dawn:schema/pressure major 1 with bounded integer min |
| Pack | dawn:pack/works 1.0.0 requires the feature and base:template/transform major 1 |

### Startup and extension rules

1. Read candidate manifests without initiating gameplay. Validate IDs, API ranges, state versions, schema ownership, required providers and present optional versions. Decouple data from code dependencies. Link pack references only after providers register. An absent optional provider omits its bridge. Unconditional references to it fail.
2. Build dependency edges provider → consumer. Topologically select the ASCII-smallest ready ID. Within fixed host phases run in that order, then by local handler ID and stable instance ID. Keep existing Steam ordering inside its port. Never depend on file order, import completion or locale. A cycle reports its edge path.
3. Register capabilities keyed by ID and major. Resolve exactly one provider per key. Expose read-only list and lookup operations with versions, schemas, enablement and absence reasons. Compile recipes to validated provider handles once per catalog generation. Freeze before migration and replay. No mutation during dispatch.
4. Compose variants by referring to a versioned template and supplying fields. A derived recipe gets its own ID. Flatten acyclic template inheritance at build time with explicit replaced fields and whole-array replacement. Reject missing bases, unknown fields and conflicting patches. Default to additive contributions. Allow an override only at an explicitly replaceable data slot, with a named target digest, dependency and one selected replacement in the profile lock. No command, save codec or handler shadowing. Treat a replacement as a catalog revision and pin old jobs.
5. On errors return a diagnostic with stage, code, responsible ID, field path, expected/actual value and remediation. Show rejected optional installs in the pack report and keep the previous generation active. Missing required code for an existing profile opens protected recovery with raw export. Never substitute another recipe or clear progress. Record the resolved module order, releases, schema versions and catalog digest for reproduction.

## One transformation, many recipes

| Technique | Appropriate use | Limit |
| --- | --- | --- |
| Declarative template and composition | Combine debit lines, reusable predicates, rate demand, time and credit lines. A new combination is data. | Cannot express an unknown rule without a provider. |
| Abstract class and inheritance | A module may share a private abstract adapter for related machine controllers with a small stable contract. | Deep subclasses multiply combinations and hide metadata. Avoid per-recipe objects and runtime instanceof discovery. |
| Typed extension hook | A machine supplies a schema and pure pressure check with declared reads, blocker and wake events. | Hooks cannot mutate stock, call clocks, advance RNG or bypass settlement. New stateful behavior needs a module. |

Production owns one transition path. Compile conditions to a stable ordered conjunction. Evaluate against immutable data during quotation and admission, then before each funded tick for continuing constraints. Recheck under the transaction revision. On a false condition pause and subscribe to the declared changes. An exception aborts the draft and reports a provider fault. The planner and executor use the same decoder and predicate.

### Worked early-electric example

An optional Dawn Works pack adds a laminator and a recipe for a sealed winding. It uses existing transform v1 plus the laminator pressure capability. All local names below belong to dawn unless qualified. This is future content outside Steam parity.

| Field | One batch |
| --- | --- |
| Consumed | Two units from the conductive-strip item tag and 50 millifluid units of coolant |
| Required | One installed programming circuit set to program/winding, exclusive, no wear |
| Conditions | Laminator tier 1 or higher, pressure at least 3 |
| Work | Four funded one-second ticks at six power units per tick |
| Outputs | One sealed winding, one trim and 40 millifluid units of warm coolant |

For two windings, expand four strips and 100 coolant, reserve destination space per batch and project 48 units of work across eight funded ticks on one lane. No energy stock is debited. Pin a concrete eligible tag member per line by stable ID after respecting player pins and availability. This example requires one member to cover each batch line. A second lane sharing the exclusive socket waits. Two physical machines need separate installed circuits to run together. A pack variant can select a shared read-only program for parallel lanes on one machine. A new pressure rule needs only the feature folder and its tests. A second recipe using that rule needs only pack data and validation. Neither requires editing the host.

## Planner, leases and persistence

- **Quote.** Expand only consumed deficits into producer edges. Guaranteed outputs and byproducts follow ADR 02. Match reusable requirements separately by compatible item or tag, program, remaining durability and location. Installed means a matching socket on the selected instance. Stock means a particular reusable unit outside consumable balances. Exclude pledged or locked units from spending. Track reusable availability across planned intervals. Never multiply a circuit by batch count, add a producer edge, debit it or credit a copy.
- **Missing.** Try permitted alternative machines and recipes in stable order. If no compatible unit exists, return missing-circuit with program and eligible socket, or install-required if a suitable unit is uninstalled. No order, debit or reservation. Offer a separate acquire/install action and requote after the change. Insufficient wear capacity returns tool-service-required.
- **Occupied.** An otherwise compatible busy unit yields waiting-for-circuit with owner and wake reason. A player may accept a complete waiting quote under ADR 02 stock reservation rules. Keep the order's ordinary input reservations but hold no circuit, machine, output space or power until admission. Revalidate on release or configuration change. A disappeared match blocks the accepted order for explicit replan or cancel. An unaccepted quote holds nothing.
- **Admission.** Under one revision check machine, all inputs, power feasibility, output capacity and all required leases in stable resource-ID order. Acquire all or none and move consumables to escrow. Readers may coexist only for identical immutable configuration on the same permitted scope. Exclusive excludes all other holders. Neither mode permits removal, spending or reprogramming. Queue by persisted scheduler order and stop admitting readers ahead of a waiting writer. On power loss retain the batch and locks. No partial lease waits.
- **Completion.** Use order/node/batch identity to atomically settle every output, apply wear once, retire a depleted tool, release leases and advance the completion watermark. A sealed result awaiting delivery retains its leases until commit. A reusable circuit remains installed or in stock throughout. ADR 02's catalyst return means unlocking here.
- **Cancel and restart.** Cancel removes queued work, wait tickets, ordinary reservations and future promises. Started batches drain to stock, retaining escrow, output claims and leases until settlement. Save cancellation intent. Persist chosen IDs and program revisions, socket bindings, lease modes and holder sets, wear budget, wait ordering, remaining ticks, escrow, power cursor, output claims, completion markers, generation and pinned catalog together. Restore before admitting new work. Validate holder ↔ batch correspondence and uniqueness. Inconsistency opens recovery. Never reacquire a second unit or rerun a completed debit.
- **Trace.** With one installed circuit and two eligible lanes, A starts at tick 0 and B waits. Snapshot at tick 2. Cancel A's remaining queue. At tick 4 its started batch delivers once and releases the circuit. B may start at that boundary and finish at tick 8. Reloading at tick 8 changes nothing. Repeating with shared access, enough inputs and 12 power lets both finish at tick 4. With only six power, ADR 02's funded-tick fairness applies.

## Builder review decisions

- Writer priority starts only when all non-lease requirements are available and the writer is first by scheduler order across its requested locks. Recompute before every grant. Losing eligibility removes the priority barrier immediately, so a prerequisite-producing reader can proceed. Never acquire a subset.
- Check projected durability at quote time. Reserve wear only with the exclusive lease at admission. A later accepted order may wait for service. Show that risk on the quote. Persist the in-flight wear claim and apply it once at completion.
- Pin exact behavior build digests alongside data for active jobs. Retain the previous compatible build until they drain, or require an explicit tested state and job migration before promotion. Reject activation if neither is possible. Never replay a pinned job with a different implementation of the same major.

See the [registry evidence](../../registry-coverage.md) for verified structural families and proposed extensions beyond the base shape.

## Scale check

Index recipe postings by machine, tier, tag, output and reusable requirement. Index actual installed programs by machine and socket and maintain availability per scope. Use compact immutable rows and pooled predicate handles. Allocate holders only for active batches. Wake waiters on relevant changes. No scan of the catalog, class instantiation per recipe or asynchronous callback inside replay. Pin all active terms before advancing and split event jumps at any lease, power, wear or pressure change.

Run [ADR 02's full load matrix](../../scale.md) with 120,000 recipes, 700 multiblock and 3,000 single designs at required load. Include 50% circuit-gated recipes, shared contention and an exclusive writer after 100 readers. Measure startup, peak memory, lookup, quote, scheduler and eight-hour replay against the existing budgets. Compare every lease and output with explicit ticks and shuffled module discovery. These are acceptance targets only.
