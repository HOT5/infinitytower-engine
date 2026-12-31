import type { Catalog, CompiledRecipe } from "./catalog";
import { block } from "./feature-contract";
import { enoughWear, noMatch, validUnit, type Batch, type Workshop } from "./workshop-model";

export function unitIndex(state: Workshop) {
  const index = new Map<string, string[]>();
  for (const id of Object.keys(state.units).sort()) {
    const { item } = state.units[id];
    const ids = index.get(item) ?? [];
    ids.push(id);
    index.set(item, ids);
  }
  return index;
}

type UnitIndex = ReturnType<typeof unitIndex>;
type Grants = Batch["holds"];

export function matchUnits(state: Workshop, catalog: Catalog, recipe: CompiledRecipe, machine: string, units: UnitIndex) {
  const choices: string[][] = [];
  for (const [i, line] of recipe.require.entries()) {
    const compatible = recipe.sockets[i].flatMap(item => units.get(item) ?? []).sort();
    const located = compatible.filter(id => validUnit(state.units[id], recipe, i, recipe.sockets[i], machine));
    if (!located.length) {
      const saw = compatible.some(id => !line.program || state.units[id].program === line.program);
      return { blocker: noMatch(recipe, i, saw, catalog), choices };
    }
    const ready = located.filter(id => enoughWear(state.units[id], Number(line.wear ?? 0)));
    if (!ready.length) return { blocker: block("tool-service-required", "Service the workshop tool.", "stock"), choices };
    choices.push(ready);
  }
  if (!chooseGrants(state, recipe, choices)) {
    return { blocker: block("missing-tool", "Each reusable requirement needs a separate matching unit.", "socket", "stock"), choices };
  }
  return { choices };
}

export function chooseGrants(state: Workshop, recipe: CompiledRecipe, choices: readonly (readonly string[])[],
  allowed: (unit: string, mode: Grants[number]["mode"]) => boolean = () => true): Grants | undefined {
  const assignments = new Map<string, number>();
  for (const [i] of choices.entries()) {
    const seen = new Set<string>();
    const bind = (requirement: number): boolean => {
      for (const unit of choices[requirement]) {
        const mode = recipe.require[requirement].mode;
        if (seen.has(unit) || !allowed(unit, mode)) continue;
        seen.add(unit);
        const previous = assignments.get(unit);
        if (previous !== undefined && !bind(previous)) continue;
        assignments.set(unit, requirement);
        return true;
      }
      return false;
    };
    if (!bind(i)) return undefined;
  }
  return [...assignments].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([unit, i]) => ({
    unit, mode: recipe.require[i].mode, revision: state.units[unit].revision, wear: Number(recipe.require[i].wear ?? 0)
  }));
}

export function available(state: Workshop, unit: string, mode: Grants[number]["mode"]) {
  const held = state.leases[unit];
  return !held?.length || (mode === "shared" && held.every(holder =>
    holder.mode === "shared" && holder.revision === state.units[unit].revision));
}

export function circuitWait(state: Workshop, choices: readonly (readonly string[])[]) {
  const owners = [...new Set(choices.flatMap(group => group.flatMap(unit => state.leases[unit]?.map(holder => holder.order) ?? [])))];
  return block("waiting-for-circuit", owners.length ? `Circuit held by order ${owners.join(", ")}.`
    : "A queued order is next for this circuit.", "lease", "socket");
}
