import { expect, test } from "vitest";
import { packs } from "../../src/content/outpost";
import { candidates, stage } from "../../src/engine/next/discovery";
import { Recovery, startOutpost } from "../../src/state/outpost";
import { extended, polished, prepared, submit, toolsLayout, winding } from "../orders/workshop-fixture";

test("online, bulk and repeated restart agree at 2, 4 and 8 seconds of exclusive contention", () => {
  const online = prepared();
  submit(online, winding, "alpha");
  submit(online, winding, "beta");
  const bulk = startOutpost(6000, online.bytes());
  let resumed = startOutpost(6000, online.bytes());
  for (const at of [8000, 10000, 14000]) {
    for (let tick = online.state.cursorMs + 1000; tick <= at; tick += 1000) online.advance(tick);
    bulk.advance(at);
    resumed.advance(at);
    resumed = startOutpost(at, resumed.bytes());
    expect(resumed.bytes()).toBe(online.bytes());
    expect(bulk.bytes()).toBe(online.bytes());
  }
  expect(resumed.state.inventory["dawn:item/winding"]).toBe("2");
  expect(resumed.state.workshop.units["winding-key"].revision).toBe(1);
});

test("cancel queued work releases reservations, cancel started work drains once on reload", () => {
  const game = prepared();
  submit(game, winding, "alpha", 2);
  submit(game, winding, "beta");
  game.advance(8000);
  game.send({ kind: "cancel", requestId: "beta" });
  game.send({ kind: "cancel", requestId: "alpha" });
  const a = game.state.workshop.orders.find(order => order.id === "alpha")!;
  const b = game.state.workshop.orders.find(order => order.id === "beta")!;
  expect(a).toMatchObject({ phase: "draining", reserves: {}, batch: { ticksLeft: 2 } });
  expect(b).toMatchObject({ phase: "cancelled", reserves: {} });
  expect(b.batch).toBeUndefined();
  const recovered = startOutpost(10000, game.bytes());
  recovered.advance(10000);
  expect(recovered.state.workshop.orders.find(order => order.id === "alpha")).toMatchObject({ phase: "cancelled", next: 1 });
  expect(recovered.state.inventory["dawn:item/winding"]).toBe("1");
  expect(recovered.state.inventory["dawn:fluid/coolant"]).toBe("100");
  expect(recovered.state.workshop.leases).toEqual({});
  expect(recovered.state.workshop.units["winding-key"].machine).toBe("laminator");
  expect(startOutpost(10000, recovered.bytes()).bytes()).toBe(recovered.bytes());
});

test("wear claims recover exactly once and write interruption leaves the prior generation", () => {
  const game = prepared({ custom: true });
  submit(game, polished, "wear");
  game.advance(8000);
  const bytes = game.bytes();
  const recovered = startOutpost(8000, bytes, extended(), toolsLayout);
  expect(() => recovered.advance(10000, () => { throw Error("storage interrupted"); })).toThrow("storage interrupted");
  expect(recovered.bytes()).toBe(bytes);
  recovered.advance(10000);
  const final = startOutpost(10000, recovered.bytes(), extended(), toolsLayout);
  expect(final.state.workshop.units.lap.durability).toBe(1);
  expect(final.state.inventory["dawn:item/winding"]).toBe("1");
  expect(() => startOutpost(10000, bytes)).toThrow(/compatible workshop/);
});

test("missing holder correspondence and changed providers preserve raw recovery bytes", () => {
  const game = prepared();
  submit(game, winding, "alpha");
  game.advance(8000);
  const save = JSON.parse(game.bytes());
  save.state.workshop.leases = {};
  const raw = JSON.stringify(save);
  try {
    startOutpost(8000, raw);
    expect.unreachable("accepted a missing holder");
  } catch (error) {
    expect(error).toBeInstanceOf(Recovery);
    expect(error).toMatchObject({ raw, message: expect.stringMatching(/correspondence/) });
  }
  const changed = stage(candidates.map(feature => feature.id === "dawn:feature/laminator"
    ? { ...feature, release: "1.1.1" } : feature), packs);
  expect(() => startOutpost(8000, game.bytes(), changed)).toThrow(/compatible workshop/);
});
