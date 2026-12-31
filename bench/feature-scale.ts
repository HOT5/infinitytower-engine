import { strict as assert } from "node:assert";
import { cpus, platform, release, totalmem } from "node:os";
import { execFileSync } from "node:child_process";
import { createProfile } from "../src/engine/next/builtins";
import { candidates, stage, type Generation } from "../src/engine/next/discovery";
import { digest } from "../src/engine/next/feature-contract";
import { createWorkshop } from "../src/engine/next/workshop";
import { addCount, MAX_ACTIVE, sum, type Counts, type WorkOrder, type WorkshopProfile } from "../src/engine/next/workshop-model";
import { quote } from "../src/engine/next/workshop-plan";
import { admit, advanceWorkshop } from "../src/engine/next/workshop-run";

const seed = 4701;
const duration = 28_800;
const sizes = [
  { shape: "proof", rows: 3, multi: 0, single: 3, packs: 1 },
  { shape: "medium", rows: 30_000, multi: 175, single: 750, packs: 10 },
  { shape: "required", rows: 120_000, multi: 700, single: 3000, packs: 10 },
  { shape: "stress", rows: 240_000, multi: 1400, single: 6000, packs: 10 }
];
const loads = [
  { load: "empty", placed: 0, running: 0, queued: 0 },
  { load: "typical", placed: 500, running: 100, queued: 50 },
  { load: "required", placed: 10_000, running: 1000, queued: 500 },
  { load: "stress", placed: 50_000, running: 5000, queued: 2000 }
];
const method = (a: number[], p: number) => [...a].sort((a, b) => a - b)[Math.ceil(a.length * p) - 1];
const describe = (samples: number[]) => ({
  samples: samples.length, p50: +method(samples, .50).toFixed(3),
  p95: +method(samples, .95).toFixed(3), max: +Math.max(...samples).toFixed(3)
});
const measure = <T>(run: () => T) => {
  const started = performance.now();
  const result = run();
  return { ms: performance.now() - started, result };
};
const pad = (value: number) => value.toString().padStart(6, "0");
const space = (i: number) => `load${i}`;

function authored(size: typeof sizes[number]) {
  const contents = Array.from({ length: size.packs }, (_, i) => {
    const ns = space(i);
    const good = (name: string, medium = "item", reusable = false) => ({
      id: `${ns}:${medium}/${name}`, label: name, medium, capacity: "1000000000", ...(reusable ? { reusable } : {})
    });
    return { id: `${ns}:pack/scale`, release: "1.0.0", schema: 1,
      requires: i ? [{ id: "load0:pack/scale", range: "^1.0.0" }] : [],
      features: [{ id: "base:feature/production", range: "^1.0.0" }, { id: "dawn:feature/laminator", range: "^1.0.0" }],
      goods: [good("feed"), good("alternate"), good("result"), good("trim", "fluid"), good("key", "item", true)],
      tags: [{ id: `${ns}:tag/feed`, medium: "item", members: [`${ns}:item/feed`, `${ns}:item/alternate`] }],
      machines: [] as object[], recipes: [] as object[], variants: [], overrides: [], references: []
    };
  });
  const machineCount = size.multi + size.single;
  for (let i = 0; i < machineCount; i++) {
    const n = i % size.packs;
    contents[n].machines.push({
      id: `${space(n)}:machine/m${pad(i)}`, label: `Station ${i + 1}`, tier: 2, lanes: 1, sockets: 1,
      ...(i < size.multi ? { pattern: ["XXCXX", "XXXXX"] } : {})
    });
  }
  for (let i = 0; i < size.rows; i++) {
    const machineIndex = i % machineCount;
    const owner = machineIndex % size.packs;
    const ns = space(owner);
    const cross = i % 5 === 0;
    const inputSpace = cross ? "load0" : ns;
    const gated = (i + seed) % 2 === 0;
    contents[owner].recipes.push({
      id: `${ns}:recipe/r${pad(i)}`, label: `Workpiece ${i + 1}`, machine: `${ns}:machine/m${pad(machineIndex)}`, tier: 1,
      template: { id: "base:template/transform", major: 1 }, ticks: [1, 10, 100][i % 3], drawPerTick: "6",
      consume: [
        { medium: "item", match: i % 20 === 0 ? { tag: `${inputSpace}:tag/feed` } : { item: `${inputSpace}:item/feed` }, units: "2" }
      ],
      require: gated ? [{ match: { item: `${ns}:item/key` }, location: "installed",
        mode: i % 3 ? "shared" : "exclusive", program: `${ns}:program/work` }] : [],
      conditions: i % 10 === 0 ? [{ kind: { id: "dawn:condition/pressure", major: 1 }, params: { min: 3 } }] : [],
      produce: [{ medium: "item", key: `${ns}:item/result`, units: "1" },
        ...(i % 10 === 0 ? [{ medium: "fluid", key: `${ns}:fluid/trim`, units: "2" }] : [])]
    });
  }
  return contents;
}

function populate(generation: Generation, load: typeof loads[number]) {
  const { catalog } = generation;
  const total = load.running + load.queued;
  const eligible = [...catalog.machines.keys()];
  const placed = Array.from({ length: load.placed }, (_, i) => ({
    id: `placed-${pad(i)}`, definition: eligible[i % eligible.length]
  }));
  const units = placed.slice(0, load.running).map(machine => {
    const ns = machine.definition.split(":")[0];
    return { id: `key-${machine.id}`, item: `${ns}:item/key`, program: `${ns}:program/work`, machine: machine.id, socket: 0 };
  });
  const state = createWorkshop(createProfile(0), catalog, { machines: placed, units });
  state.workshop.pressure = 3;
  state.workshop.power = Math.floor(load.running * 4.8);
  const funds: Counts = {};
  const orders: WorkOrder[] = [];
  for (let i = 0; i < total; i++) {
    const machine = placed[i % load.running];
    const postings = catalog.byMachine.get(machine.definition)!;
    const recipe = catalog.recipes.get(postings[(i + seed) % postings.length])!;
    const inputs = recipe.inputs.map((items, j) => ({ item: items.at(-1)!, units: Number(recipe.consume[j].units) }));
    const reserves = sum(inputs);
    for (const [item, count] of Object.entries(reserves)) addCount(funds, item, count);
    orders.push({ id: `order-${pad(i)}`, sequence: i + 1, ticket: i + 1, requested: 1, recipe: recipe.id,
      nodes: [{ recipe: recipe.id, machine: machine.id, inputs }], next: 0, reserves, phase: "queued" });
  }
  state.workshop.orders = orders;
  state.workshop.nextOrder = state.workshop.nextTicket = total + 1;
  state.inventory = { ...state.inventory, ...Object.fromEntries(Object.entries(funds).map(([item, units]) => [item, String(units + 3000)])) };
  admit(state, catalog);
  return state;
}

function workload(gen: Generation, load: typeof loads[number], reps: number) {
  if (load.running + load.queued > MAX_ACTIVE) return { ...load, refused: `Configured limit of ${MAX_ACTIVE} open orders` };
  const { catalog } = gen;
  const before = populate(gen, load);
  assert.equal(before.workshop.orders.filter(order => order.batch).length, load.running);
  const bulk = [];
  let end: WorkshopProfile = before;
  for (let i = 0; i < reps; i++) {
    const run = measure(() => advanceWorkshop(before, duration * 1000, catalog));
    bulk.push(run.ms);
    end = run.result;
  }
  let explicit = before;
  const ticks = [];
  for (let tick = 1; tick <= duration; tick++) {
    const run = measure(() => advanceWorkshop(explicit, tick * 1000, catalog));
    explicit = run.result;
    if (tick <= 1000) ticks.push(run.ms);
  }
  const correctness = digest(end);
  assert.equal(correctness, digest(explicit));
  assert.equal(end.workshop.orders.filter(order => order.phase === "completed").length, load.running + load.queued);
  assert.deepEqual(end.workshop.leases, {});
  const size = [100, 1000];
  const plans = [];
  if (load.running) {
    const known = end.workshop.orders[0].recipe;
    const recipe = catalog.recipes.get(known)!;
    const stock = { ...end, inventory: { ...end.inventory, ...Object.fromEntries(recipe.inputs.flat()
      .map(item => [item, "1000000"])) } };
    for (const nodes of size) {
      const samples = [];
      for (let i = 0; i < 100; i++) {
        const run = measure(() => quote(stock, catalog, known, nodes));
        assert.equal(run.result.nodes.length, nodes);
        samples.push(run.ms);
      }
      plans.push({ nodes, ...describe(samples) });
    }
  }
  return { ...load, admitted: before.workshop.orders.filter(order => order.batch).length,
    replayMs: describe(bulk), schedulerMs: describe(ticks), quoteMs: plans, digest: correctness };
}

const selected = process.argv.slice(2);
console.log(JSON.stringify({ seed, duration, node: process.version, os: `${platform()} ${release()}`, cpu: cpus()[0]?.model,
  ramMiB: Math.round(totalmem() / 2 ** 20), head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  environment: "Node resident-catalog probe. Browser paint, paging and power mode are outside this run." }));
for (const size of sizes.filter(entry => !selected.length || selected.includes(entry.shape))) {
  global.gc?.();
  const baseline = process.memoryUsage();
  const raw = authored(size);
  const bytes = Buffer.byteLength(JSON.stringify(raw));
  const compiled = measure(() => stage(candidates, raw));
  assert.equal(compiled.result.catalog.recipes.size, size.rows);
  const incrementalCompileRssMiB = Math.round((process.memoryUsage().rss - baseline.rss) / 2 ** 20);
  const recipes = [...compiled.result.catalog.recipes.keys()];
  const sample = Array.from({ length: 100 }, (_, i) => {
    const id = recipes[(i * 193 + seed) % size.rows];
    return measure(() => compiled.result.catalog.byMachine.get(compiled.result.catalog.recipes.get(id)!.machine)!.slice(0, 40)).ms;
  });
  const results = [];
  for (const load of loads) results.push(workload(compiled.result, load, size.shape === "required" ? 20 : 1));
  console.log(JSON.stringify({ ...size, bytes, coldCompileMs: Math.round(compiled.ms), incrementalCompileRssMiB,
    lookupMs: describe(sample), results }));
}
