import type { Catalog, CompiledRecipe } from "./catalog";
import { block, type Blocker, LIMIT } from "./feature-contract";
import { available, chooseGrants, circuitWait, matchUnits, unitIndex } from "./workshop-leases";
import { addCount, eligibleMachines, MAX_NODES, onHand, openOrder, products, type Counts, type Node,
  type WorkshopProfile } from "./workshop-model";

export interface Quote {
  recipe: string;
  batches: number;
  revision: number;
  clock: number;
  nodes: readonly Node[];
  reserves: Counts;
  blocker?: Blocker;
}

type Station = { machine: string; waiting?: Blocker; blocker?: undefined } |
  { machine?: undefined; waiting?: undefined; blocker: Blocker };

export function quote(state: WorkshopProfile, catalog: Catalog, recipeId: string, batches = 1): Quote {
  const { workshop } = state;
  const nodes: Node[] = [];
  const reserves: Counts = {};
  const head = { recipe: recipeId, batches, revision: workshop.revision, clock: state.cursorMs };
  const failed = (blocker: Blocker): Quote => ({ ...head, nodes: [], reserves: {}, blocker });
  const root = catalog.recipes.get(recipeId);
  if (!root || !Number.isSafeInteger(batches) || batches < 1 || batches > MAX_NODES) {
    return failed(block("invalid-order", "Choose a known recipe and a valid batch count."));
  }

  const machines = eligibleMachines(workshop, catalog);
  const units = unitIndex(workshop);
  const machineChoices = new Map<string, Station>();
  function chooseMachine(recipe: CompiledRecipe): Station {
    let rejected: Blocker | undefined;
    let occupied: { machine: string; waiting: Blocker } | undefined;
    for (const machine of machines.get(recipe.machine) ?? []) {
      const matches = matchUnits(workshop, catalog, recipe, machine, units);
      if (matches.blocker) {
        rejected ??= matches.blocker;
        continue;
      }
      if (chooseGrants(workshop, recipe, matches.choices, (unit, mode) => available(workshop, unit, mode))) return { machine };
      occupied ??= { machine, waiting: circuitWait(workshop, matches.choices) };
    }
    return occupied ?? { blocker: rejected ?? block("machine-unavailable", "Place a compatible station.", "machine") };
  }

  function station(recipe: CompiledRecipe) {
    if (!machineChoices.has(recipe.id)) machineChoices.set(recipe.id, chooseMachine(recipe));
    return machineChoices.get(recipe.id)!;
  }

  const rootStation = station(root);
  if (rootStation.blocker) return failed(rootStation.blocker);
  let waiting = rootStation.waiting;
  const reserved: Counts = {};
  for (const order of workshop.orders) {
    if (openOrder(order)) for (const [item, amount] of Object.entries(order.reserves)) addCount(reserved, item, amount);
  }

  const virtual: Counts = {};
  const path = new Set<string>();
  const real = (item: string) => Math.min(LIMIT, onHand(state, catalog, item)) - (reserved[item] ?? 0) - (reserves[item] ?? 0);
  let candidateVisits = 0;
  let error: Blocker | undefined;
  const log: { ledger: Counts; item: string; value: number }[] = [];
  function adjust(ledger: Counts, item: string, value: number) {
    addCount(ledger, item, value);
    log.push({ ledger, item, value });
  }
  function checkpoint() {
    return { changes: log.length, nodes: nodes.length, waiting };
  }
  function undo(point: ReturnType<typeof checkpoint>) {
    while (log.length > point.changes) {
      const { ledger, item, value } = log.pop()!;
      addCount(ledger, item, -value);
    }
    nodes.length = point.nodes;
    waiting = point.waiting;
  }
  const budget = () => block("plan-budget", "Split this order into smaller requests.");

  function fill(item: string, count: number): boolean {
    const availableUnits = () => real(item) + (virtual[item] ?? 0);
    while (count > availableUnits()) {
      if (++candidateVisits > 50_000 || nodes.length >= MAX_NODES) {
        error = budget();
        return false;
      }
      const point = checkpoint();
      const before = availableUnits();
      let produced = false;
      for (const producer of catalog.byOutput.get(item) ?? []) {
        if (++candidateVisits > 50_000) {
          error = budget();
          return false;
        }
        const recipe = catalog.recipes.get(producer)!;
        if (recipe.manualSeed || path.has(producer)) continue;
        if (expand(recipe) && availableUnits() > before) {
          produced = true;
          break;
        }
        undo(point);
      }
      if (!produced) return false;
    }
    const stock = Math.min(real(item), count);
    adjust(reserves, item, stock);
    adjust(virtual, item, stock - count);
    return true;
  }

  function expand(recipe: CompiledRecipe): boolean {
    const selected = station(recipe);
    if (!selected.machine) {
      error = selected.blocker;
      return false;
    }
    if (nodes.length >= MAX_NODES || path.size >= 64) {
      error = budget();
      return false;
    }
    path.add(recipe.id);
    const inputs: Node["inputs"] = [];
    function bind(i: number): boolean {
      if (i === recipe.consume.length) return true;
      const units = Number(recipe.consume[i].units);
      const candidates = [...recipe.inputs[i]].sort((a, b) => {
        const difference = Number(real(b) + (virtual[b] ?? 0) >= units) -
          Number(real(a) + (virtual[a] ?? 0) >= units);
        return difference || (a < b ? -1 : a > b ? 1 : 0);
      });
      const point = checkpoint();
      for (const item of candidates) {
        if (++candidateVisits > 50_000) {
          error = budget();
          return false;
        }
        if (fill(item, units)) {
          inputs[i] = { item, units };
          if (bind(i + 1)) return true;
        }
        undo(point);
      }
      error ??= block("input-shortage", `Need ${units} × ${catalog.goods.get(candidates[0])!.label}.`, "stock");
      return false;
    }
    const feasible = bind(0);
    path.delete(recipe.id);
    if (!feasible) return false;
    for (const [item, units] of Object.entries(products(recipe))) adjust(virtual, item, units);
    if (nodes.length >= MAX_NODES) {
      error = budget();
      return false;
    }
    nodes.push({ recipe: recipe.id, machine: selected.machine, inputs });
    waiting ??= selected.waiting;
    return true;
  }

  for (let count = 0; count < batches; count++) {
    error = undefined;
    if (!expand(root)) return failed(error ?? block("input-shortage", "Gather more stock first.", "stock"));
  }
  return { ...head, nodes, reserves, ...(waiting ? { blocker: waiting } : {}) };
}
