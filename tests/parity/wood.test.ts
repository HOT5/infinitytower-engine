import { expect, test } from "vitest";
import trace from "../reference/wood.json";
import { builtins, createProfile, reload, project } from "../../src/engine/next/builtins";
import { createHost } from "../../src/engine/next/host";

for (const [name, time, original, steps] of [
  ["fresh", 0, undefined, trace.fresh],
  ["mixed", 61000, trace.mixedV21.original, trace.mixedV21.steps]
] as const) {
  test(name + " matches each legacy checkpoint with and without reload", () => {
    for (const modules of [builtins, [...builtins].reverse()]) {
      const dispatch = createHost(modules);
      for (const restart of [false, true]) {
        let state = createProfile(time, original);
        for (const { before, command, blockReason, after } of steps) {
          expect(project(state)).toStrictEqual(before);
          const result = dispatch(state, { ...command, kind: "gather" });
          expect(command.kind).toBe("gather");
          expect(project(state)).toStrictEqual(before);
          expect(result.blockReason).toBe(blockReason);
          state = result.state;
          if (restart) {
            const restored = reload(JSON.stringify(state), time);
            expect(restored).toStrictEqual(state);
            state = restored;
          }
          expect("original" in state ? state.original : undefined).toBe(original);
          expect(project(state)).toStrictEqual(after);
        }
      }
    }
  });
}

test("paused progress survives verbatim input and rejects changed snapshots", () => {
  const original = " " + trace.mixedV21.original + "\n";
  const state = createProfile(61000, original);
  expect(reload(JSON.stringify(state), 61000)).toMatchObject({ original });
  expect(() => reload(JSON.stringify(state), 62000)).toThrow();
  expect(() => reload(JSON.stringify({ ...state, legacy: null }), 61000)).toThrow();
  expect(() => createProfile(61000, original.replace('"9"', '"-9"'))).toThrow();
  expect(() => createProfile(61000, original.replace('"version":21', '"version":20'))).toThrow();
});
