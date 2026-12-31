import { expect, test } from "vitest";
import { builtins, createProfile } from "../../src/engine/next/builtins";
import { fixture, withPress } from "../../src/engine/next/orders";
import { createHost } from "../../src/engine/next/host";
import trace from "../reference/wood.json";

const order = { kind: "order", requestId: "one", output: "fixture:brace", nowMs: 0 } as const;
const tick = (nowMs: number) => ({ kind: "advance", nowMs } as const);

function setup(modules = withPress(builtins)) {
  const run = createHost(modules);
  let state = createProfile(0);
  for (const step of trace.fresh) {
    state = run(state, { ...step.command, kind: "gather" }).state;
    expect(state).toEqual(step.after);
  }
  return { run, state };
}

test("two dependent batches conserve two wood across a one-second restart", () => {
  const { run, state } = setup();
  const start = run(state, order).state;
  expect(start.order?.nodes).toMatchObject([
    { predecessor: null, remaining: 1, ticks: 2 },
    { predecessor: "fixture:cut", remaining: 1, ticks: 1 }
  ]);
  const first = run(start, tick(1000)).state;
  expect(first.inventory.wood).toBe("0");
  expect(first.order?.escrow).toEqual({ wood: "2" });
  expect(first.order?.ticksLeft).toBe(1);
  const second = run(first, tick(2000)).state;
  expect(second.order?.escrow).toEqual({ "fixture:strip": "1" });
  expect(second.inventory["fixture:brace"]).toBe("0");
  const end = run(second, tick(3000)).state;
  expect(end.inventory).toMatchObject({ wood: "0", "fixture:strip": "0", "fixture:brace": "1" });
  expect(end.order).toMatchObject({ escrow: {}, completed: 1, ticksLeft: 0,
    nodes: [{ remaining: 0 }, { remaining: 0 }] });
  for (const snapshot of [start, first, end]) {
    expect(run(JSON.parse(JSON.stringify(snapshot)), tick(3000)).state).toEqual(end);
  }
  expect(run(start, tick(3000)).state).toEqual(end);
  const reversed = setup(withPress(builtins).reverse());
  expect(reversed.run(reversed.run(reversed.state, order).state, tick(3000)).state).toEqual(end);
});

test("rejects unavailable capacity, shortages and malformed recipes before spending", () => {
  const { run, state } = setup();
  expect(() => run(createProfile(0), order)).toThrow();
  expect(() => createHost(builtins)(state, order)).toThrow();
  const [cut, press] = fixture.recipes;
  for (const recipes of [[cut, press, { ...cut, id: "fixture:alt" }],
    [{ ...cut, input: press.output }, press], [{ ...cut, amount: "-1" }, press]]) {
    expect(() => withPress(builtins, { ...fixture, recipes })).toThrow();
  }
  for (const pack of [{ ...fixture, power: 0 }, { ...fixture, installed: false }]) {
    expect(() => createHost(withPress(builtins, pack))(state, order)).toThrow();
  }
  expect(state).toEqual(trace.fresh[1].after);
});

test("idle clocks match the pinned whole-second reference with the pack installed", () => {
  const run = createHost(withPress(builtins));
  for (const [time, original, steps] of [
    [0, undefined, trace.fresh],
    [61000, trace.mixedV21.original, trace.mixedV21.steps]
  ] as const) {
    let state = createProfile(time, original);
    for (const { command, after } of steps) {
      const result = run(state, { ...command, kind: "gather" });
      expect(result.blockReason).toBeNull();
      state = result.state;
      expect(state).toStrictEqual({ ...after, ...(original ? { original } : {}) });
    }
    const base = state;
    for (const delta of [1000, 2000, 3000, 3000]) {
      state = run(state, tick(time + delta)).state;
      expect(state).toStrictEqual({ ...base, cursorMs: time + delta });
    }
  }
});
