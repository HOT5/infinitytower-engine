import { expect } from "vitest";
import { packs, outpostLayout } from "../../src/content/outpost";
import { candidates, stage } from "../../src/engine/next/discovery";
import { startOutpost, type Outpost } from "../../src/state/outpost";

export const winding = "dawn:recipe/winding";
export const parallel = "field:recipe/parallel-winding";
export const polished = "dawn:recipe/polish";
export const dependent = "dawn:recipe/join-windings";

export function submit(game: Outpost, recipe: string, id: string, batches = 1) {
  expect(game.accept(game.quote(recipe, batches), id)).toBeUndefined();
}

export function extended() {
  const [works, shared] = packs;
  const root = works.recipes[2];
  return stage(candidates, [{
    ...works,
    goods: [...works.goods, { id: "dawn:item/lap", label: "Polishing lap", medium: "item", capacity: "1", reusable: true }],
    recipes: [...works.recipes.slice(0, 2), {
      ...root, require: root.require.map(line => ({ ...line, mode: "shared" }))
    }, {
      ...root, id: polished, label: "Polish a winding", replaceable: false, manualSeed: true, ticks: 4, drawPerTick: "0", conditions: [],
      require: [{ match: { item: "dawn:item/lap" }, location: "stock", mode: "exclusive", wear: "2" }]
    }, {
      ...root, id: dependent, label: "Join two windings", replaceable: false,
      consume: [{ medium: "item", match: { item: "dawn:item/winding" }, units: "1" }],
      produce: [{ medium: "item", key: "dawn:item/trim", units: "2" }]
    }]
  }, shared]);
}

export const toolsLayout = { ...outpostLayout, units: [...outpostLayout.units,
  { id: "lap", item: "dawn:item/lap", durability: 3 }] };

export function prepared({ power = 12, custom = false }: { power?: number; custom?: boolean } = {}) {
  const game = custom ? startOutpost(0, undefined, extended(), toolsLayout) : startOutpost(0);
  for (let i = 0; i < 10; i++) game.send({ kind: "gather", sourceId: "forest-wood" });
  expect(game.send({ kind: "socket", unit: "winding-key", machine: "laminator" })).toBeUndefined();
  game.send({ kind: "configure", power, pressure: 3 });
  submit(game, "dawn:recipe/strip", "prep-strips", 3);
  submit(game, "dawn:recipe/coolant", "prep-coolant", 3);
  game.advance(6000);
  return game;
}
