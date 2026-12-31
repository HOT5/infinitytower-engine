import type { Outpost } from "./outpost";
import { addCount, onHand, openOrder, type Counts } from "../engine/next/workshop-model";
import { explain } from "../engine/next/workshop-run";

export function selectOutpost(game: Outpost) {
  const { state, generation } = game;
  const { catalog } = generation;
  const { workshop } = state;
  const reserved: Counts = {};
  const claimed: Counts = {};
  for (const order of workshop.orders) {
    for (const [item, count] of Object.entries(order.reserves)) addCount(reserved, item, count);
    for (const [item, count] of Object.entries(order.batch?.claims ?? {})) addCount(claimed, item, count);
  }
  const inventory = [...catalog.goods.values()].filter(good => !good.reusable).map(good => ({
    ...good, count: onHand(state, catalog, good.id), reserved: reserved[good.id] ?? 0, claimed: claimed[good.id] ?? 0
  }));
  const orders = workshop.orders.filter(openOrder);
  const recent = workshop.orders.filter(order => !openOrder(order)).slice(-4).reverse();
  return {
    inventory, recipe: (id: string) => catalog.recipes.get(id), power: workshop.power, pressure: workshop.pressure,
    serial: workshop.nextOrder, unit: workshop.units["winding-key"], holders: workshop.leases["winding-key"] ?? [],
    references: [...catalog.references.values()],
    features: generation.features.map(feature => ({
      ...feature, rules: [...generation.capabilities.values()].filter(rule => rule.provider === feature.id)
    })),
    orders: [...orders, ...recent].map(order => {
      const current = order.nodes[order.next];
      const task = current && catalog.recipes.get(current.recipe)!;
      const blocker = explain(state, catalog, order);
      const status = order.phase === "queued" ? blocker?.code === "waiting-for-circuit" || blocker?.code === "waiting-for-lane"
        ? "Queued" : "Blocked" : blocker ? "Paused" : order.phase === "draining" ? "Finishing batch" :
        { running: "Running", cancelled: "Cancelled", completed: "Complete" }[order.phase];
      return {
        id: order.id, name: catalog.recipes.get(order.recipe)!.label, task: task?.label,
        machine: current?.machine, lane: order.batch?.lane, status, blocker, open: openOrder(order),
        cancellable: order.phase === "queued" || order.phase === "running", remaining: order.batch?.ticksLeft,
        progress: order.batch && task ? task.ticks - order.batch.ticksLeft : undefined, total: task?.ticks
      };
    })
  };
}
