import fixture from "../../content/press.json";
import { quantity } from "./stock";

export { fixture };
export type Recipe = typeof fixture.recipes[number];

export function compilePress(pack: typeof fixture) {
  const byOutput = new Map<string, Recipe>();
  const ids = new Set<string>();
  for (const recipe of pack.recipes) {
    if (ids.has(recipe.id) || byOutput.has(recipe.output)) throw Error("duplicate or ambiguous recipe");
    if (!Number.isSafeInteger(recipe.ticks) || recipe.ticks <= 0 || !quantity(recipe.amount).gt(0)) {
      throw Error("invalid recipe");
    }
    ids.add(recipe.id);
    byOutput.set(recipe.output, recipe);
  }
  const nodes = [];
  let resource = "fixture:brace";
  while (resource !== "wood") {
    const recipe = byOutput.get(resource);
    if (!recipe || nodes.length >= 2) throw Error("missing or cyclic producer");
    if (nodes.length && nodes[0].amount !== "1") throw Error("unsupported batch count");
    nodes.unshift({ ...recipe, remaining: 1, predecessor: byOutput.get(recipe.input)?.id ?? null });
    resource = recipe.input;
  }
  if (nodes.length !== 2 || nodes.length !== pack.recipes.length) throw Error("invalid fixture graph");
  return nodes;
}
