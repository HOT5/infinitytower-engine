import { expect, test } from "vitest";
import { startOutpost } from "../../src/state/outpost";
import { selectOutpost } from "../../src/state/outpost-view";
import { outpostLayout, packs } from "../../src/content/outpost";
import { candidates, stage } from "../../src/engine/next/discovery";
import { dependent, parallel, polished, prepared, submit, winding } from "./workshop-fixture";

test("the winding prerequisite quotes a missing circuit without adding producer work or spending wood", () => {
  const game = startOutpost(0);
  game.send({ kind: "gather", sourceId: "forest-wood" });
  const before = game.bytes();
  const result = game.quote("dawn:recipe/winding");
  expect(result.blocker?.code).toBe("install-required");
  expect(result.nodes).toEqual([]);
  expect(game.bytes()).toBe(before);
});

test("an eligible writer waits for the reader, and a later reader cannot take the free lane", () => {
  const game = prepared();
  submit(game, parallel, "read-a");
  expect(game.quote(winding).blocker?.code).toBe("waiting-for-circuit");
  submit(game, winding, "writer");
  submit(game, parallel, "read-b");
  const states = () => selectOutpost(game).orders.slice(0, 3).map(row => [row.id, row.status]);
  expect(states()).toEqual([["read-a", "Running"], ["writer", "Queued"], ["read-b", "Queued"]]);
  expect(game.send({ kind: "socket", unit: "winding-key", machine: null })?.code).toBe("waiting-for-circuit");
  game.advance(10000);
  expect(game.state.workshop.leases["winding-key"]?.map(holder => holder.order)).toEqual(["writer"]);
  game.advance(14000);
  expect(game.state.workshop.leases["winding-key"]?.map(holder => holder.order)).toEqual(["read-b"]);
  game.advance(18000);
  expect(game.state.inventory["dawn:item/winding"]).toBe("3");
  expect(game.state.workshop.leases).toEqual({});
  expect(game.state.workshop.units["winding-key"].machine).toBe("laminator");
});

test("writer priority starts after its reader produces the prerequisite", () => {
  const game = prepared({ custom: true });
  submit(game, parallel, "read-a");
  submit(game, dependent, "writer");
  const order = game.state.workshop.orders.at(-1)!;
  expect(order.nodes.map(node => node.recipe)).toEqual([winding, dependent]);
  expect(order.batch?.holds[0].mode).toBe("shared");
  expect(game.state.workshop.leases["winding-key"]).toHaveLength(2);
  game.advance(10000);
  expect(game.state.workshop.leases["winding-key"]).toMatchObject([{ order: "writer", mode: "exclusive" }]);
  game.advance(14000);
  expect(game.state.inventory["dawn:item/winding"]).toBe("1");
  expect(game.state.inventory["dawn:item/trim"]).toBe("4");
});

test.each([[12, 10000], [6, 14000]])("shared lanes finish at the funded boundary with %d power", (power, finish) => {
  const game = prepared({ power });
  submit(game, parallel, "reader-one");
  submit(game, parallel, "reader-two");
  expect(game.state.workshop.leases["winding-key"]).toHaveLength(2);
  game.advance(finish - 1000);
  expect(Number(game.state.inventory["dawn:item/winding"] ?? 0)).toBeLessThan(2);
  game.advance(finish);
  expect(game.state.inventory["dawn:item/winding"]).toBe("2");
});

test("pressure loss holds the batch and stale quotes cannot spend", () => {
  const game = prepared();
  const offer = game.quote(winding);
  game.send({ kind: "configure", power: 12, pressure: 0 });
  expect(game.accept(offer, "stale")?.code).toBe("stale-quote");
  submit(game, winding, "pressure-test");
  expect(selectOutpost(game).orders[0].blocker?.code).toBe("low-pressure");
  game.send({ kind: "configure", power: 12, pressure: 3 });
  game.advance(8000);
  game.send({ kind: "configure", power: 0, pressure: 3 });
  game.advance(12000);
  expect(game.state.workshop.orders.at(-1)?.batch?.ticksLeft).toBe(2);
  expect(game.state.workshop.leases["winding-key"]).toHaveLength(1);
  game.send({ kind: "configure", power: 6, pressure: 3 });
  game.advance(14000);
  expect(game.state.inventory["dawn:item/winding"]).toBe("1");
});

test("exclusive stock tool wears once, without changing consumable stock", () => {
  const game = prepared({ custom: true });
  submit(game, polished, "wear");
  game.advance(8000);
  expect(game.state.workshop.units.lap.durability).toBe(3);
  expect(game.state.workshop.orders.at(-1)?.batch?.holds[0]).toMatchObject({ unit: "lap", wear: 2 });
  game.advance(10000);
  expect(game.state.workshop.units.lap.durability).toBe(1);
  expect(game.quote(polished).blocker?.code).toBe("tool-service-required");
  expect(game.state.inventory["dawn:item/lap"]).toBeUndefined();
});

test("a writer stops a later reader after one hundred simultaneous readers", () => {
  const [works, field] = packs;
  const catalog = stage(candidates, [{ ...works,
    goods: works.goods.map(good => good.medium === "fluid" ? { ...good, capacity: "10000" } : good),
    machines: works.machines.map(machine => machine.id === "dawn:machine/laminator" ? { ...machine, lanes: 128 } : machine)
  }, field]);
  const game = startOutpost(0, undefined, catalog, outpostLayout);
  for (let i = 0; i < 204; i++) game.send({ kind: "gather", sourceId: "forest-wood" });
  game.send({ kind: "socket", unit: "winding-key", machine: "laminator" });
  game.send({ kind: "configure", power: 600, pressure: 3 });
  submit(game, "dawn:recipe/strip", "strips", 102);
  submit(game, "dawn:recipe/coolant", "coolant", 102);
  game.advance(204000);
  for (let i = 0; i < 100; i++) submit(game, parallel, `reader-${i}`);
  submit(game, winding, "writer");
  submit(game, parallel, "late-reader");
  expect(game.state.workshop.leases["winding-key"]).toHaveLength(100);
  game.advance(208000);
  expect(game.state.workshop.leases["winding-key"]).toMatchObject([{ order: "writer", mode: "exclusive" }]);
  game.advance(212000);
  expect(game.state.workshop.leases["winding-key"]).toMatchObject([{ order: "late-reader", mode: "shared" }]);
  game.advance(216000);
  expect(game.state.inventory["dawn:item/winding"]).toBe("102");
});
