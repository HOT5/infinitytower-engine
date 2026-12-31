import { expect, test } from "vitest";
import { steamContent } from "./src/content/steam";
import { advanceSteam, createInitialSteamState, applySteamCommand } from "./src/engine/steam";
import { migrateV21ToSteam, resumeSteamSave } from "./src/engine/save/migrate";
import { serializeSteam, toSteamEnvelope } from "./src/engine/save/schema";
import trace from "./wood.json";

test("whole seconds after the two shared gathers", () => {
  for (const [initial, steps] of [
    [createInitialSteamState(0, steamContent), trace.fresh],
    [migrateV21ToSteam(JSON.parse(trace.mixedV21.original), 61000, steamContent), trace.mixedV21.steps]
  ]) {
    let state = initial;
    for (const { command } of steps) state = applySteamCommand(state, command, steamContent).state;
    const base = serializeSteam(state);
    for (const delta of [1000, 2000, 3000, 3000]) {
      const cursorMs = initial.cursorMs + delta;
      state = advanceSteam(state, cursorMs, steamContent).state;
      expect(serializeSteam(state)).toEqual({ ...base, cursorMs });
    }
    const saved = JSON.parse(JSON.stringify(toSteamEnvelope(state, state.cursorMs)));
    const resumed = resumeSteamSave(saved, state.cursorMs, steamContent);
    expect(resumed.ok).toBe(true);
    expect(serializeSteam(resumed.state)).toEqual(serializeSteam(state));
  }
});

test("characterize repeated fractional time before any timing decision", () => {
  const initial = createInitialSteamState(0, steamContent);
  const once = advanceSteam(initial, 1500, steamContent).state;
  const twice = advanceSteam(once, 1500, steamContent).state;
  expect([once.cursorMs, once.remainderMs]).toEqual([1000, 500]);
  expect([twice.cursorMs, twice.remainderMs]).toEqual([2000, 0]);
});
