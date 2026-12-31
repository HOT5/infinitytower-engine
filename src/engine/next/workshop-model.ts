import { z } from "zod";
import type { Catalog } from "./catalog";
import { id, localId, nat, positive, access, block, type Blocker, type MachineView } from "./feature-contract";
import { layout, type Unit, type Recipe } from "./pack-schema";
import type { Profile } from "./profile";
import { quantity } from "./stock";

export const MAX_NODES = 10_000;
export const MAX_ORDERS = 2_500;
export const MAX_ACTIVE = 2_000;
export const counts = z.record(id, positive);
const binding = z.strictObject({ item: id, units: positive });
export const nodeSchema = z.strictObject({ recipe: id, machine: localId, inputs: z.array(binding).max(32) });
const leaseGrant = z.strictObject({ unit: localId, mode: access, revision: nat, wear: nat });
export const batchSchema = z.strictObject({
  lane: nat, ticksLeft: nat, holds: z.array(leaseGrant).max(16), escrow: counts, claims: counts
});
export const orderSchema = z.strictObject({
  id: localId, sequence: positive, ticket: positive, recipe: id, requested: positive,
  nodes: z.array(nodeSchema).min(1).max(MAX_NODES), next: nat, reserves: counts,
  phase: z.enum(["queued", "running", "draining", "completed", "cancelled"]),
  batch: batchSchema.optional()
});
const holder = z.strictObject({ order: localId, node: nat, mode: access, revision: nat, wear: nat });
export const workshopSchema = z.strictObject({
  revision: nat, nextOrder: positive, nextTicket: positive, powerCursor: nat, power: nat.max(10_000), pressure: nat.max(10),
  machines: z.record(localId, layout.shape.machines.element),
  units: z.record(localId, layout.shape.units.element),
  orders: z.array(orderSchema).max(MAX_ORDERS),
  leases: z.record(localId, z.array(holder).min(1).max(MAX_ACTIVE))
});

export type Node = z.infer<typeof nodeSchema>;
export type Batch = z.infer<typeof batchSchema>;
export type WorkOrder = z.infer<typeof orderSchema>;
export type Workshop = z.infer<typeof workshopSchema>;
export type Counts = z.infer<typeof counts>;

declare module "./profile" {
  interface Slices { workshop?: Workshop }
}
export type WorkshopProfile = Profile & { workshop: Workshop };

export function workshop(state: Profile): WorkshopProfile {
  if (!state.workshop) throw Error("Workshop profile unavailable");
  return state as WorkshopProfile;
}

export function addCount(count: Counts, id: string, value: number) {
  const next = (count[id] ?? 0) + value;
  if (!nat.safeParse(next).success) throw Error(`Invalid stock arithmetic for ${id}.`);
  if (next) count[id] = next;
  else delete count[id];
}

export function sum(lines: readonly Node["inputs"][number][]) {
  const counts: Counts = {};
  for (const { item, units } of lines) addCount(counts, item, units);
  return counts;
}

export const products = (recipe: Recipe) => sum(recipe.produce.map(out => ({ item: out.key, units: Number(out.units) })));
export const stockId = (catalog: Catalog, item: string) => catalog.goods.get(item)?.legacyStock ?? item;

export function onHand(state: Profile, catalog: Catalog, item: string) {
  const units = quantity(state.inventory[stockId(catalog, item)] ?? "0").toNumber();
  return Number.isSafeInteger(units) && units >= 0 ? units : 0;
}

export const openOrder = (order: WorkOrder) => order.phase === "running" || order.phase === "queued" || order.phase === "draining";

export function draftWorkshop(state: WorkshopProfile): WorkshopProfile {
  const { workshop } = state;
  return {
    ...state,
    workshop: {
      ...workshop, units: { ...workshop.units },
      orders: workshop.orders.map(order => openOrder(order)
        ? { ...order, reserves: { ...order.reserves }, ...(order.batch ? { batch: { ...order.batch } } : {}) }
        : order),
      leases: Object.fromEntries(Object.entries(workshop.leases).map(([id, holders]) => [id, [...holders]]))
    }
  };
}

export function eligibleMachines(state: Workshop, catalog: Catalog) {
  const byDefinition = new Map<string, string[]>();
  for (const machineId of Object.keys(state.machines).sort()) {
    const { definition } = state.machines[machineId];
    if (!catalog.machines.has(definition)) continue;
    const entries = byDefinition.get(definition) ?? [];
    entries.push(machineId);
    byDefinition.set(definition, entries);
  }
  return byDefinition;
}

export function view(state: Workshop, catalog: Catalog, machine: string): MachineView {
  return Object.freeze({ tier: catalog.machines.get(state.machines[machine].definition)!.tier, pressure: state.pressure });
}

export function validUnit(unit: Unit, recipe: Recipe, requirement: number, items: readonly string[], machine: string) {
  const line = recipe.require[requirement];
  return items.includes(unit.item) && (!line.program || unit.program === line.program) &&
    (line.location === "stock" ? unit.machine === undefined : unit.machine === machine);
}

export function enoughWear(unit: Unit, wear: number) {
  return unit.durability === undefined ? !wear : unit.durability > 0 && unit.durability >= wear;
}

export function noMatch(recipe: Recipe, index: number, sawUnit: boolean, catalog: Catalog): Blocker {
  const { location, program } = recipe.require[index];
  const { machine, sockets } = catalog.recipes.get(recipe.id)!;
  const target = program?.split("/").at(-1) ?? catalog.goods.get(sockets[index][0])!.label;
  const station = catalog.machines.get(machine)!.label;
  return location === "installed" && sawUnit
    ? block("install-required", `Install the ${target} circuit in the ${station}.`, "socket")
    : block(program ? "missing-circuit" : "missing-tool", `Find ${target} for the ${station}.`, "socket", "stock");
}
