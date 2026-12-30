import { expect, test } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { steamContent } from "./src/content/steam";
import { createInitialSteamState, applySteamCommand } from "./src/engine/steam";
import { migrateV21ToSteam, resumeSteamSave } from "./src/engine/save/migrate";
import { serializeSteam, toSteamEnvelope } from "./src/engine/save/schema";
import { v21SteamFixture, steamWalkthrough, stock } from "./tests/unit/steam/fixtures";

function resume(bytes, time) {
  const result = resumeSteamSave(JSON.parse(bytes), time, steamContent);
  if (!result.ok) throw Error(result.reason);
  return result.state;
}

function snapshot(state) {
  const { inventory, facts, counters, legacy, proof } = serializeSteam(state);
  return structuredClone({
    cursorMs: state.cursorMs, remainderMs: state.remainderMs, rng: state.rng,
    inventory, facts, counters, legacy, proof
  });
}

function capture(initial, nowMs) {
  let state = initial;
  const steps = [];
  for (const { action } of steamWalkthrough.slice(0, 2)) {
    const command = { ...action, nowMs };
    const before = snapshot(state);
    const { state: next, blockReason } = applySteamCommand(state, command, steamContent);
    expect(blockReason).toBeNull();
    expect(stock(next, "wood")).toBe(String(steps.length + 1));
    expect(next.legacy).toEqual(initial.legacy);
    const bytes = JSON.stringify(toSteamEnvelope(next, nowMs));
    const loaded = resume(bytes, nowMs);
    expect(serializeSteam(loaded)).toEqual(serializeSteam(next));
    steps.push({ before, command, blockReason, after: snapshot(next) });
    state = next;
  }
  return steps;
}

test("pinned Forest wood", () => {
  const raw = v21SteamFixture();
  const original = JSON.stringify(raw);
  const mixed = migrateV21ToSteam(raw, 61000, steamContent);
  expect(serializeSteam(resume(original, 61000))).toEqual(serializeSteam(mixed));
  const trace = {
    fresh: capture(createInitialSteamState(0, steamContent), 0),
    mixedV21: { original, steps: capture(mixed, 61000) }
  };
  expect(JSON.stringify(raw)).toBe(original);
  const bytes = JSON.stringify(trace, null, 2) + "\n";
  writeFileSync("actual.json", bytes);
  expect(bytes).toBe(readFileSync("wood.json", "utf8"));
});
