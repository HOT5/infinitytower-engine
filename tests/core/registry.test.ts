import { expect, test } from "vitest";
import { builtins, createProfile, reload } from "../../src/engine/next/builtins";
import { createHost } from "../../src/engine/next/host";
import { register } from "../../src/engine/next/registry";
import { credit } from "../../src/engine/next/stock";

const [stock, steam] = builtins;

test("registration rejects conflicting or incomplete graphs", () => {
  expect(() => register([steam])).toThrow(/missing/);
  expect(() => register([stock, stock])).toThrow(/duplicate/);
  expect(() => register([{ ...stock, requires: [steam.id] }, steam])).toThrow(/cycle/);
  expect(() => register([...builtins, { ...steam, id: "test:other" }])).toThrow(/duplicate/);
  expect(register([steam, stock]).map(m => m.id)).toEqual([stock.id, steam.id]);
});

test.each(["-1", "NaN", "Infinity", "", "1garbage"])("rejects %s", amount => {
  const state = createProfile(0);
  expect(() => credit(state.inventory, "wood", amount)).toThrow();
  expect(() => reload(JSON.stringify({ ...state, inventory: { wood: amount } }), 0)).toThrow();
  expect(state.inventory.wood).toBe("0");
});

test("rejects unrelated actions, clocks and precision loss", () => {
  const state = createProfile(0);
  const dispatch = createHost(builtins);
  const command = { kind: "gather", sourceId: "forest-wood", nowMs: 0 } as const;
  expect(() => dispatch(state, { ...command, sourceId: "mine-stone" })).toThrow();
  expect(() => dispatch(state, { ...command, nowMs: 1 })).toThrow();
  expect(() => credit({ wood: "1e+50" }, "wood", "1")).toThrow();
  expect(state).toEqual(createProfile(0));
});
