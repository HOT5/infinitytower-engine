import type { Catalog, CompiledRecipe } from "./catalog";
import { block, type Blocker, type MachineView } from "./feature-contract";
import { credit, debit } from "./stock";
import { available, chooseGrants, circuitWait, matchUnits, unitIndex } from "./workshop-leases";
import { addCount, draftWorkshop, MAX_ACTIVE, onHand, products, stockId, sum, view,
  type Batch, type Counts, type WorkOrder, type WorkshopProfile } from "./workshop-model";

type Ready = { order: WorkOrder; recipe: CompiledRecipe; lane: number; claims: Counts; escrow: Counts; choices: string[][] };
type Context = ReturnType<typeof admissionContext>;

function requirements(recipe: CompiledRecipe, machine: MachineView): Blocker | undefined {
  for (const check of recipe.checks) {
    try {
      const result = check(machine);
      if (result) return result;
    } catch (cause) {
      throw Error(`The provider for ${recipe.id} failed.`, { cause });
    }
  }
}

function admissionContext(state: WorkshopProfile) {
  const lanes = new Map<string, Set<number>>();
  const claims: Counts = {};
  let active = 0;
  for (const order of state.workshop.orders) {
    if (!order.batch) continue;
    const { machine } = order.nodes[order.next];
    if (!lanes.has(machine)) lanes.set(machine, new Set());
    lanes.get(machine)!.add(order.batch.lane);
    for (const [item, amount] of Object.entries(order.batch.claims)) addCount(claims, item, amount);
    active++;
  }
  return { lanes, claims, active, units: unitIndex(state.workshop) };
}

function prepare(state: WorkshopProfile, catalog: Catalog, order: WorkOrder, context: Context):
  { ready: Ready } | { blocker: Blocker } {
  const { workshop } = state;
  const { machine, recipe: recipeId, inputs } = order.nodes[order.next];
  const recipe = catalog.recipes.get(recipeId)!;
  const station = catalog.machines.get(workshop.machines[machine].definition)!;
  if (workshop.power < Number(recipe.drawPerTick)) {
    return { blocker: block("power-shortage", `Set generator output to at least ${recipe.drawPerTick}.`, "power") };
  }
  const environmental = requirements(recipe, view(workshop, catalog, machine));
  if (environmental) return { blocker: environmental };
  const held = context.lanes.get(machine);
  let lane = 0;
  while (held?.has(lane)) lane++;
  if (lane >= station.lanes || context.active >= MAX_ACTIVE) {
    return { blocker: lane >= station.lanes ? block("waiting-for-lane", `Waiting for a free ${station.label} lane.`, "machine")
      : block("waiting-for-scheduler", "Waiting for a workshop scheduler slot.", "machine") };
  }
  const escrow = sum(inputs);
  for (const [item, count] of Object.entries(escrow)) {
    if ((order.reserves[item] ?? 0) < count || onHand(state, catalog, item) < count) {
      return { blocker: block("input-shortage", `Waiting for ${catalog.goods.get(item)!.label}.`, "stock") };
    }
  }
  const claims = products(recipe);
  for (const [item, count] of Object.entries(claims)) {
    const good = catalog.goods.get(item)!;
    if (onHand(state, catalog, item) + (context.claims[item] ?? 0) + count - (escrow[item] ?? 0) > Number(good.capacity)) {
      return { blocker: block("output-full", `Make room for ${good.label}.`, "stock", "capacity") };
    }
  }
  const matches = matchUnits(workshop, catalog, recipe, machine, context.units);
  if (matches.blocker) return { blocker: matches.blocker };
  return { ready: { order, recipe, lane, claims, escrow, choices: matches.choices } };
}

function priority(state: WorkshopProfile, candidates: readonly Ready[]) {
  const writers = new Map<string, WorkOrder>();
  for (const { order, recipe, choices } of candidates) {
    if (recipe.require.every(line => line.mode !== "exclusive")) continue;
    const grants = chooseGrants(state.workshop, recipe, choices, (unit) => !writers.has(unit));
    if (!grants) continue;
    for (const grant of grants) if (grant.mode === "exclusive") writers.set(grant.unit, order);
  }
  return writers;
}

function acquire(state: WorkshopProfile, catalog: Catalog, ready: Ready, holds: Batch["holds"], context: Context) {
  const { order, recipe, lane, claims, escrow } = ready;
  for (const [item, count] of Object.entries(escrow)) {
    state.inventory = debit(state.inventory, stockId(catalog, item), String(count));
    addCount(order.reserves, item, -count);
  }
  for (const lock of holds) {
    const { unit, ...grant } = lock;
    (state.workshop.leases[unit] ??= []).push({ ...grant, order: order.id, node: order.next });
  }
  order.phase = "running";
  order.batch = { lane, ticksLeft: recipe.ticks, holds, claims, escrow };
  const { machine } = order.nodes[order.next];
  if (!context.lanes.has(machine)) context.lanes.set(machine, new Set());
  context.lanes.get(machine)!.add(lane);
  for (const [item, count] of Object.entries(claims)) addCount(context.claims, item, count);
  context.active++;
}

function queued(state: WorkshopProfile) {
  return state.workshop.orders.filter(order => order.phase === "queued").sort((a, b) => a.ticket - b.ticket);
}

export function admit(state: WorkshopProfile, catalog: Catalog) {
  const queue = queued(state);
  if (!queue.length) return;
  const context = admissionContext(state);
  const candidates = queue.flatMap(order => {
    const result = prepare(state, catalog, order, context);
    return "ready" in result ? [result.ready] : [];
  });
  const writers = priority(state, candidates);
  for (const entry of candidates) {
    const result = prepare(state, catalog, entry.order, context);
    if (!("ready" in result)) continue;
    const ready = result.ready;
    const holds = chooseGrants(state.workshop, ready.recipe, ready.choices, (unit, mode) => {
      const writer = writers.get(unit);
      return available(state.workshop, unit, mode) && (writer === undefined || writer.ticket >= ready.order.ticket ||
        writer.phase !== "queued" || !("ready" in prepare(state, catalog, writer, context)));
    });
    if (holds) acquire(state, catalog, ready, holds, context);
  }
}

function neededAfter(order: WorkOrder, item: string, catalog: Catalog) {
  let total = 0;
  let needed = 0;
  for (let i = order.next + 1; i < order.nodes.length; i++) {
    const node = order.nodes[i];
    for (const line of node.inputs) if (line.item === item) total += line.units;
    needed = Math.max(needed, total);
    for (const out of catalog.recipes.get(node.recipe)!.produce) if (out.key === item) total -= Number(out.units);
  }
  return needed;
}

function releaseBatch(state: WorkshopProfile, catalog: Catalog, order: WorkOrder) {
  const batch = order.batch!;
  const draining = order.phase === "draining";
  for (const [item, count] of Object.entries(batch.claims)) {
    if (onHand(state, catalog, item) + count > Number(catalog.goods.get(item)!.capacity)) return false;
  }
  for (const [item, count] of Object.entries(batch.claims)) {
    const slot = stockId(catalog, item);
    state.inventory = credit(state.inventory[slot] === undefined ? { ...state.inventory, [slot]: "0" } : state.inventory,
      slot, String(count));
    if (!draining) {
      const wanted = neededAfter(order, item, catalog) - (order.reserves[item] ?? 0);
      if (wanted > 0) addCount(order.reserves, item, Math.min(wanted, count));
    }
  }
  const { leases, units } = state.workshop;
  for (const { unit, wear } of batch.holds) {
    if (wear) {
      const remaining = units[unit].durability! - wear;
      if (remaining === 0) delete units[unit];
      else units[unit] = { ...units[unit], durability: remaining };
    }
    const held = leases[unit].filter(holder => holder.order !== order.id);
    if (held.length) leases[unit] = held;
    else delete leases[unit];
  }
  order.next++;
  delete order.batch;
  order.phase = draining ? "cancelled" : order.next === order.nodes.length ? "completed" : "queued";
  if (order.phase !== "queued") order.reserves = {};
  else order.ticket = state.workshop.nextTicket++;
  return true;
}

function tick(state: WorkshopProfile, catalog: Catalog) {
  const { workshop } = state;
  const running = workshop.orders.filter(order => order.batch).sort((a, b) => a.ticket - b.ticket);
  const start = running.findIndex(order => order.ticket > workshop.powerCursor);
  if (start > 0) running.push(...running.splice(0, start));
  let power = workshop.power;
  let changed = false;
  let released = false;
  for (const order of running) {
    const batch = order.batch!;
    if (batch.ticksLeft === 0) {
      released = releaseBatch(state, catalog, order) || released;
      continue;
    }
    const node = order.nodes[order.next];
    const recipe = catalog.recipes.get(node.recipe)!;
    const draw = Number(recipe.drawPerTick);
    if (draw > power || requirements(recipe, view(workshop, catalog, node.machine))) continue;
    power -= draw;
    if (draw) workshop.powerCursor = order.ticket;
    batch.ticksLeft--;
    if (!batch.ticksLeft) released = releaseBatch(state, catalog, order) || released;
    changed = true;
  }
  if (released) admit(state, catalog);
  return changed || released;
}

export function advanceWorkshop(previous: WorkshopProfile, nowMs: number, catalog: Catalog): WorkshopProfile {
  if ((nowMs - previous.cursorMs) % 1000 !== 0 || nowMs < previous.cursorMs) throw Error("Use whole seconds.");
  if (nowMs === previous.cursorMs) return previous;
  if (!previous.workshop.orders.some(order => order.batch)) return { ...previous, cursorMs: nowMs };
  const state = draftWorkshop(previous);
  for (let at = previous.cursorMs; at < nowMs; at += 1000) {
    if (!tick(state, catalog)) break;
  }
  return { ...state, cursorMs: nowMs };
}

export function explain(state: WorkshopProfile, catalog: Catalog, order: WorkOrder): Blocker | undefined {
  if (order.batch) {
    if (order.batch.ticksLeft === 0) return block("output-full", "Finished batch is waiting for storage.", "capacity");
    const { machine, recipe } = order.nodes[order.next];
    const row = catalog.recipes.get(recipe)!;
    if (Number(row.drawPerTick) > state.workshop.power) {
      return block("power-shortage", `Set generator output to at least ${row.drawPerTick}.`, "power");
    }
    return requirements(row, view(state.workshop, catalog, machine));
  }
  if (order.phase !== "queued") return undefined;
  const context = admissionContext(state);
  const result = prepare(state, catalog, order, context);
  if ("blocker" in result) return result.blocker;
  return circuitWait(state.workshop, result.ready.choices);
}
