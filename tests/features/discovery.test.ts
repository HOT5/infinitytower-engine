import { expect, test } from "vitest";
import { candidates, stage } from "../../src/engine/next/discovery";
import { packs } from "../../src/content/outpost";
import { startOutpost } from "../../src/state/outpost";

test("startup discovers the laminator and compiles variants deterministically", () => {
  const other = stage([...candidates].reverse(), [...packs].reverse());
  const live = startOutpost(0);
  expect(live.generation.key).toBe(other.key);
  expect(live.generation.modules.map(module => [module.id, module.command]))
    .toEqual(other.modules.map(module => [module.id, module.command]));
  expect(live.generation.features.map(feature => feature.id)).toContain("dawn:feature/laminator");
  expect(live.generation.catalog.recipes.has("dawn:recipe/winding")).toBe(true);
  expect(live.generation.catalog.recipes.has("field:recipe/parallel-winding")).toBe(true);
  expect(live.state.workshop?.orders).toEqual([]);
});

test("rejected generations preserve the running one and identify the contributor", () => {
  const live = startOutpost(0);
  const missing = candidates.filter(feature => feature.id !== "dawn:feature/laminator");
  expect(() => stage(missing, packs)).toThrow(/dawn:pack\/works.*laminator/);
  expect(() => stage(candidates, [{ ...packs[0], schema: 99 }, ...packs.slice(1)])).toThrow(/schema/);
  expect(live.generation.key).toBe(stage(candidates, packs).key);
});

test("absent optional bridges report a reason, present incompatible versions and feature cycles reject", () => {
  const stock = candidates.find(feature => feature.id === "base:feature/stock")!;
  const laminator = candidates.find(feature => feature.id === "dawn:feature/laminator")!;
  const bridge = {
    ...stock, id: "survey:feature/bridge", label: "Site bridge",
    optional: [{ id: "survey:feature/sites", range: "^1.0.0" }], bridge: ["survey:feature/sites"]
  };
  const report = stage([...candidates, bridge], packs).features.find(feature => feature.id === bridge.id);
  expect(report).toMatchObject({ enabled: false, reason: expect.stringContaining("survey:feature/sites") });
  expect(() => stage([...candidates, bridge, { ...stock, id: "survey:feature/sites", release: "2.0.0" }], packs))
    .toThrow(/survey:feature\/bridge.*survey:feature\/sites/);
  expect(() => stage(candidates.map(feature => feature.id === stock.id
    ? { ...stock, requires: [{ id: laminator.id, range: "^1.0.0" }] }
    : feature), packs)).toThrow(/cycle.*base:feature\/stock/);
  expect(() => stage(candidates.map(feature => feature.id === laminator.id
    ? { ...feature, capabilities: [laminator.capabilities[0], laminator.capabilities[0]] }
    : feature), packs)).toThrow(/schema-owner-or-conflict.*dawn:feature\/laminator/);
});
