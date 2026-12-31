import type { Catalog } from "./catalog";
import { canonical, LIMIT, compare } from "./feature-contract";
import { enoughWear, onHand, openOrder, products, sum, validUnit, type Workshop, type WorkshopProfile } from "./workshop-model";

function ensure(condition: unknown, detail: string): asserts condition {
  if (!condition) throw Error(`Invalid workshop snapshot: ${detail}.`);
}

export function validateWorkshop(state: WorkshopProfile, catalog: Catalog, layout: Workshop) {
  const { workshop } = state;
  ensure(canonical(workshop.machines) === canonical(layout.machines), "station layout changed");
  const sockets = new Set<string>();
  for (const [id, unit] of Object.entries(workshop.units)) {
    const original = layout.units[id];
    ensure(unit.id === id && original?.item === unit.item && original.program === unit.program, "unknown reusable unit");
    ensure(!unit.program || unit.durability === undefined, "programming circuits are immutable");
    ensure(original.durability === undefined ? unit.durability === undefined
      : unit.durability !== undefined && unit.durability > 0 && unit.durability <= original.durability, "invalid durability");
    if (unit.machine === undefined) {
      ensure(unit.socket === undefined, "unbound socket");
    } else {
      const station = workshop.machines[unit.machine];
      const slot = `${unit.machine}/${unit.socket}`;
      ensure(station && unit.socket !== undefined && unit.socket < catalog.machines.get(station.definition)!.sockets &&
        !sockets.has(slot), "invalid or overlapping socket");
      sockets.add(slot);
    }
  }
  for (const [id, unit] of Object.entries(layout.units)) {
    ensure(unit.durability !== undefined || workshop.units[id], "immutable circuit disappeared");
  }

  const expected: Workshop["leases"] = {};
  const occupied = new Set<string>();
  const reserved = new Map<string, number>();
  const ids = new Set<string>();
  const tickets = new Set<number>();
  let seq = 0;
  ensure(workshop.powerCursor < workshop.nextTicket, "invalid power cursor");
  for (const order of workshop.orders) {
    ensure(!ids.has(order.id) && !tickets.has(order.ticket) && order.ticket < workshop.nextTicket &&
      order.sequence === ++seq && order.sequence < workshop.nextOrder, "invalid queue ordering");
    ids.add(order.id);
    tickets.add(order.ticket);
    ensure(order.next <= order.nodes.length && order.nodes.at(-1)?.recipe === order.recipe &&
      order.nodes.filter(node => node.recipe === order.recipe).length === order.requested, "invalid completion watermark");
    ensure((order.phase === "running" || order.phase === "draining") === !!order.batch &&
      (order.phase !== "completed" || order.next === order.nodes.length) &&
      (!openOrder(order) || order.next < order.nodes.length), "invalid order phase");
    for (const node of order.nodes) {
      const recipe = catalog.recipes.get(node.recipe);
      ensure(recipe && workshop.machines[node.machine]?.definition === recipe.machine &&
        node.inputs.length === recipe.consume.length, "invalid pinned node");
      for (const [i, line] of node.inputs.entries()) {
        ensure(recipe.inputs[i].includes(line.item) && Number(recipe.consume[i].units) === line.units, "invalid pinned inputs");
      }
    }
    const balance = { ...order.reserves };
    for (const [item, value] of Object.entries(balance)) {
      ensure(catalog.goods.has(item) && (order.phase === "running" || order.phase === "queued"), "orphan stock reservation");
      reserved.set(item, (reserved.get(item) ?? 0) + value);
    }
    if (order.phase === "running" || order.phase === "queued") {
      for (let i = order.next; i < order.nodes.length; i++) {
        const node = order.nodes[i];
        if (i !== order.next || !order.batch) {
          for (const line of node.inputs) {
            balance[line.item] = (balance[line.item] ?? 0) - line.units;
            ensure(balance[line.item] >= 0, "missing reserved inputs or promises");
          }
        }
        for (const [item, count] of Object.entries(products(catalog.recipes.get(node.recipe)!))) {
          balance[item] = (balance[item] ?? 0) + count;
          ensure(balance[item] <= LIMIT, "oversized reservation");
        }
      }
    }
    if (!order.batch) continue;
    const batch = order.batch;
    const node = order.nodes[order.next];
    const recipe = catalog.recipes.get(node.recipe)!;
    const lane = `${node.machine}/${batch.lane}`;
    ensure(!occupied.has(lane) && batch.lane < catalog.machines.get(recipe.machine)!.lanes, "conflicting lane");
    occupied.add(lane);
    ensure(batch.ticksLeft <= recipe.ticks && canonical(batch.escrow) === canonical(sum(node.inputs)) &&
      canonical(batch.claims) === canonical(products(recipe)), "invalid escrow or output claims");

    const bindings = new Map<number, number>();
    const bind = (grantIndex: number, seen: Set<number>): boolean => {
      const grant = batch.holds[grantIndex];
      const unit = workshop.units[grant.unit];
      for (const [i, requirement] of recipe.require.entries()) {
        if (seen.has(i) || grant.mode !== requirement.mode || grant.wear !== Number(requirement.wear ?? 0) ||
          !validUnit(unit, recipe, i, recipe.sockets[i], node.machine)) continue;
        seen.add(i);
        const previous = bindings.get(i);
        if (previous !== undefined && !bind(previous, seen)) continue;
        bindings.set(i, grantIndex);
        return true;
      }
      return false;
    };
    ensure(batch.holds.length === recipe.require.length, "lease requirement count changed");
    const heldUnits = new Set<string>();
    for (const [i, grant] of batch.holds.entries()) {
      const { unit: unitId, ...terms } = grant;
      const unit = workshop.units[unitId];
      ensure(unit && unit.revision === terms.revision && enoughWear(unit, terms.wear) &&
        !heldUnits.has(unitId) && bind(i, new Set()), "invalid lease grant");
      heldUnits.add(unitId);
      (expected[unitId] ??= []).push({ ...terms, order: order.id, node: order.next });
    }
  }
  ensure(seq + 1 === workshop.nextOrder, "order counter changed");
  for (const [item, count] of reserved) ensure(count <= onHand(state, catalog, item), "stock over-reserved");
  for (const holders of Object.values(expected)) {
    ensure(holders.length < 2 || holders.every(holder => holder.mode === "shared"), "conflicting exclusive lease");
  }
  const normalized = (leases: Workshop["leases"]) => Object.fromEntries(Object.entries(leases)
    .map(([unit, holders]) => [unit, [...holders].sort((a, b) => compare(a.order, b.order))]));
  ensure(canonical(normalized(expected)) === canonical(normalized(workshop.leases)), "holder and batch correspondence changed");
}
