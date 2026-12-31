import { expect, test } from "vitest";
import { packs } from "../../src/content/outpost";
import { candidates, stage } from "../../src/engine/next/discovery";
import { digest } from "../../src/engine/next/feature-contract";
import { decode } from "../../src/engine/next/feature-contract";
import { recipe } from "../../src/engine/next/pack-schema";

const [works, parallel] = packs;

test("compiles one hook for two authored variants and indexes item, fluid, tag and machine paths", () => {
  const { catalog, capabilities } = stage(candidates, packs);
  const a = catalog.recipes.get("dawn:recipe/winding")!;
  const b = catalog.recipes.get("field:recipe/parallel-winding")!;
  expect(a.require[0].mode).toBe("exclusive");
  expect(b.require[0].mode).toBe("shared");
  for (const row of [a, b]) {
    expect(row.checks[0]({ tier: 2, pressure: 2 })?.code).toBe("low-pressure");
    expect(row.checks[0]({ tier: 2, pressure: 3 })).toBeUndefined();
  }
  expect(capabilities.get("dawn:condition/pressure@1")?.schema.id).toBe("dawn:schema/pressure");
  expect(catalog.byOutput.get("dawn:fluid/warm-coolant")).toEqual([a.id, b.id]);
  expect(catalog.byTag.get("dawn:tag/conductive")).toEqual([a.id, b.id]);
  expect(catalog.byReusable.get("dawn:item/key")).toEqual([a.id, b.id]);
  expect(catalog.byMachine.get(a.machine)).toEqual([a.id, b.id]);
  expect(catalog.byTier.get("1")).toHaveLength(4);
  expect(catalog.references.size).toBe(1);
});

test("rejects mixed media, malformed selector unions, unknown hooks and impossible tiers", () => {
  const tag = works.tags[0];
  const base = works.recipes[2];
  const changed = (change: object) => [{ ...works, recipes: [...works.recipes.slice(0, 2), { ...base, ...change }] }, parallel];
  expect(() => stage(candidates, [{ ...works, tags: [{ ...tag, members: [...tag.members, "dawn:fluid/coolant"] }] }, parallel]))
    .toThrow(/mixed-medium/);
  expect(() => stage(candidates, changed({ consume: [{ ...base.consume[0], match: { item: "dawn:item/strip", tag: tag.id } }] })))
    .toThrow(/consume/);
  expect(() => stage(candidates, changed({ conditions: [{ kind: { id: "dawn:condition/pressure", major: 2 }, params: {} }] })))
    .toThrow(/pressure@2/);
  expect(() => stage(candidates, changed({ conditions: [{ kind: base.conditions[0].kind, params: { min: 11 } }] })))
    .toThrow(/min/);
  expect(() => stage(candidates, changed({ tier: 3 }))).toThrow(/tier 3/);
  expect(() => stage(candidates, changed({ drawPerTick: "1000000000001" }))).toThrow(/drawPerTick/);
});

test("selects one explicit data-only replacement and detects stale digests or conflicts", () => {
  const target = "dawn:recipe/winding";
  const expected = digest(decode(recipe, works.recipes[2], works.id));
  const offer = { target, expected, replace: { ticks: 5 } };
  const altered = { ...parallel, overrides: [offer] };
  expect(() => stage(candidates, [works, altered])).toThrow(/profile lock/);
  const selection = { replacements: { [target]: altered.id } };
  expect(stage(candidates, [works, altered], selection).catalog.recipes.get(target)?.ticks).toBe(5);
  expect(() => stage(candidates, [works, { ...altered, overrides: [{ ...offer, expected: "0".repeat(64) }] }], selection))
    .toThrow(/stale/);
  expect(() => stage(candidates, [works, { ...altered, overrides: [offer, offer] }], selection))
    .toThrow(/Conflicting override/);
});

test("requires explicit inheritance replacements and a seed for recycling loops", () => {
  const variant = parallel.variants[0];
  expect(() => stage(candidates, [works, { ...parallel, variants: [{ ...variant, base: variant.id }] }]))
    .toThrow(/inheritance/);
  const loop = { ...works.recipes[0], id: "dawn:recipe/recycle",
    consume: [{ medium: "item", match: { item: "dawn:item/trim" }, units: "1" }] };
  expect(() => stage(candidates, [{ ...works, recipes: [...works.recipes, loop] }, parallel])).toThrow(/producer-cycle/);
  expect(stage(candidates, [{ ...works, recipes: [...works.recipes, { ...loop, manualSeed: true }] }, parallel])
    .catalog.recipes.has(loop.id)).toBe(true);
});
