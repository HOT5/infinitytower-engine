import { expect, test } from "vitest";
import { builtins, createProfile, project } from "../../src/engine/next/builtins";
import { fixture, withPress } from "../../src/engine/next/orders";
import { generations } from "../../src/state/generations";
import trace from "../reference/wood.json";

const modules = withPress(builtins);
const gather = { kind: "gather", sourceId: "forest-wood", nowMs: 0 } as const;
const order = { kind: "order", output: "fixture:brace", requestId: "one", nowMs: 0 } as const;
const advance = (nowMs: number) => ({ kind: "advance", nowMs } as const);

function scheduled() {
  const store = generations(createProfile(0), modules);
  const writer = store.open(modules);
  writer.send(1, gather);
  writer.send(2, gather);
  writer.send(3, order);
  return store;
}

test("snapshot resume, explicit ticks and bulk agree across repeated completion", () => {
  const direct = scheduled().open(modules).send(4, advance(3000));
  const split = scheduled().open(modules);
  split.send(4, advance(1000));
  split.send(5, advance(2000));
  expect(split.send(6, advance(3000))).toStrictEqual(direct);
  const store = scheduled();
  const saved = store.open(modules).send(4, advance(1000));
  expect(saved.order?.escrow).toEqual({ wood: "2" });
  saved.inventory = {};
  expect(() => store.open(builtins)).toThrow(/module/);
  const changed = withPress(builtins, { ...fixture, revision: fixture.revision + 1 });
  expect(() => store.open(changed)).toThrow(/module/);
  const resumed = store.open([...modules].reverse());
  expect(resumed.read().inventory.wood).toBe("0");
  expect(resumed.send(5, advance(3000))).toStrictEqual(direct);
  expect(store.open(modules).send(5, advance(3000))).toStrictEqual(direct);
  expect(store.open(modules).send(6, advance(3000))).toStrictEqual(direct);
  expect(direct.inventory).toMatchObject({ wood: "0", "fixture:strip": "0", "fixture:brace": "1" });
  expect(direct.order).toMatchObject({ completed: 1, escrow: {} });
});

test.each(["before", "after"] as const)("crash %s generation switch", point => {
  const store = scheduled();
  const writer = store.open(modules);
  const before = writer.send(4, advance(1000));
  expect(() => writer.send(5, advance(3000), point)).toThrow(/interrupt/);
  const recovered = store.open(modules);
  const end = scheduled().open(modules).send(4, advance(3000));
  expect(recovered.read()).toStrictEqual(point === "before" ? before : end);
  expect(recovered.send(5, advance(3000))).toStrictEqual(end);
  expect(recovered.send(6, { ...order, nowMs: 3000 })).toStrictEqual(end);
});

test("rejects stale writers, gaps and invalid input without advancing the sequence", () => {
  const store = scheduled();
  const stale = store.open(modules);
  const writer = store.open(modules);
  const state = writer.send(4, advance(1000));
  expect(() => stale.send(5, advance(2000))).toThrow(/stale/);
  expect(() => writer.send(6, advance(3000))).toThrow();
  expect(() => writer.send(5, advance(1500))).toThrow();
  expect(() => writer.send(5, advance(0))).toThrow();
  expect(writer.send(1, gather)).toStrictEqual(state);
  expect(writer.send(5, advance(2000)).order?.escrow).toEqual({ "fixture:strip": "1" });
});

test("removing the composition restores both original traces and preserves input bytes", () => {
  for (const [nowMs, original, steps] of [
    [0, undefined, trace.fresh], [61000, trace.mixedV21.original, trace.mixedV21.steps]
  ] as const) {
    for (const list of [modules, builtins]) {
      const store = generations(createProfile(nowMs, original), list);
      for (const [index, step] of steps.entries()) {
        const session = store.open(list);
        expect(project(session.read())).toStrictEqual(step.before);
        const command = { ...gather, nowMs };
        expect(() => session.send(index + 1, command, "before")).toThrow();
        expect(project(store.open(list).read())).toStrictEqual(step.before);
        const result = session.send(index + 1, command);
        expect(project(result)).toStrictEqual(step.after);
        expect(store.open(list).send(index + 1, command)).toStrictEqual(result);
        expect("original" in result ? result.original : undefined).toBe(original);
      }
    }
  }
});
