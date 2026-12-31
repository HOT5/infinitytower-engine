import { satisfies, valid } from "semver";
import { byId, compare, decode, diagnostic, digest, immutable, indexView, keyOf, namespace,
  type Blocker, type Capability, type Feature, type MachineView } from "./feature-contract";
import { pack, recipe, type Pack, type Recipe } from "./pack-schema";

type Provider = Capability & { provider: string };
type Goods = Pack["goods"][number];
type Tag = Pack["tags"][number];
type Machine = Pack["machines"][number];
type CompiledRecipe = Recipe & {
  inputs: readonly (readonly string[])[];
  sockets: readonly (readonly string[])[];
  checks: readonly ((view: MachineView) => Blocker | undefined)[];
};

export interface PackOptions {
  replacements?: Readonly<Record<string, string>>;
}

function catalogError(owner: Pack, field: string, detail: string): never {
  return diagnostic("link", "invalid-reference", owner.id, field, detail);
}

function collect<T extends { id: string }>(packs: readonly Pack[], kind: string, entries: (owner: Pack) => readonly T[]) {
  const records = new Map<string, { value: T; owner: Pack }>();
  for (const owner of packs) {
    for (const value of [...entries(owner)].sort(byId)) {
      if (records.has(value.id) || namespace(value.id) !== namespace(owner.id) || !value.id.includes(`:${kind}/`)) {
        catalogError(owner, value.id, `Use a unique ${kind} ID in the pack namespace.`);
      }
      records.set(value.id, { value, owner });
    }
  }
  return records;
}

function packSet(rawPacks: readonly unknown[], features: ReadonlyMap<string, Feature>) {
  const packs = rawPacks.map(raw => decode(pack, raw, String((raw as { id?: string } | null)?.id ?? "unknown"))).sort(byId);
  const byPack = new Map(packs.map(owner => [owner.id, owner]));
  for (const owner of packs) {
    if (!owner.id.includes(":pack/") || !valid(owner.release)) catalogError(owner, "release", "Use a pack ID and SemVer.");
    for (const [field, needed, providers] of [
      ["features", owner.features, features], ["requires", owner.requires, byPack]
    ] as const) {
      const seen = new Set<string>();
      for (const dep of needed) {
        const provider = providers.get(dep.id);
        if (!provider || seen.has(dep.id) || !satisfies(provider.release, dep.range)) {
          catalogError(owner, field, `Install a compatible ${dep.id} ${dep.range}; found ${provider?.release ?? "absent"}.`);
        }
        seen.add(dep.id);
      }
    }
  }
  if (byPack.size !== packs.length) {
    const duplicate = packs.find((p, i) => p.id === packs[i - 1]?.id)!;
    catalogError(duplicate, "id", "Duplicate pack.");
  }
  const visited = new Set<string>();
  const walking = new Set<string>();
  function visit(owner: Pack) {
    if (walking.has(owner.id)) catalogError(owner, "requires", `Pack cycle: ${[...walking, owner.id].join(" -> ")}.`);
    if (visited.has(owner.id)) return;
    walking.add(owner.id);
    for (const dep of owner.requires) visit(byPack.get(dep.id)!);
    walking.delete(owner.id);
    visited.add(owner.id);
  }
  packs.forEach(visit);
  return packs;
}

function canRead(owner: Pack, provider: Pack) {
  return owner.id === provider.id || owner.requires.some(dep => dep.id === provider.id);
}

function linkRows(packs: readonly Pack[], replacements: PackOptions["replacements"]) {
  const rows = collect(packs, "recipe", owner => owner.recipes);
  const variants = collect(packs, "recipe", owner => owner.variants);
  const visiting = new Set<string>();
  function flatten(recipeId: string): { value: Recipe; owner: Pack } | undefined {
    const existing = rows.get(recipeId);
    if (existing) return existing;
    const variant = variants.get(recipeId);
    if (!variant) return undefined;
    const { owner, value } = variant;
    if (visiting.has(recipeId) || visiting.size >= 64) catalogError(owner, recipeId, "Invalid or excessively deep inheritance.");
    visiting.add(recipeId);
    const base = flatten(value.base);
    if (!base || !canRead(owner, base.owner)) catalogError(owner, value.base, "Declare and install the base recipe pack.");
    const row = { owner, value: decode(recipe, { ...base.value, replaceable: false, ...value.replace, id: recipeId }, owner.id, recipeId) };
    rows.set(recipeId, row);
    visiting.delete(recipeId);
    return row;
  }
  for (const [recipeId, { owner }] of variants) {
    if (rows.has(recipeId) && owner.recipes.some(value => value.id === recipeId)) catalogError(owner, recipeId, "Duplicate recipe.");
  }
  for (const recipeId of variants.keys()) flatten(recipeId);
  const offers = new Map<string, string>();
  for (const owner of packs) {
    for (const change of owner.overrides) {
      if (offers.has(change.target)) catalogError(owner, change.target, `Conflicting override from ${offers.get(change.target)}.`);
      const base = rows.get(change.target);
      if (!base?.value.replaceable || base.owner.id === owner.id || !canRead(owner, base.owner) ||
        digest(base.value) !== change.expected) {
        catalogError(owner, change.target, "Override target is stale, private or lacks a dependency.");
      }
      if (replacements?.[change.target] !== owner.id) catalogError(owner, change.target, "Select this replacement in the profile lock.");
      offers.set(change.target, owner.id);
      rows.set(change.target, { owner, value: decode(recipe, { ...base.value, ...change.replace }, owner.id, change.target) });
    }
  }
  for (const target of Object.keys(replacements ?? {})) {
    if (!offers.has(target)) diagnostic("link", "missing-override", replacements![target], target, "Restore the selected replacement.");
  }
  return rows;
}

function checkCycles(recipes: Iterable<CompiledRecipe>, outputs: Map<string, string[]>, rows: Map<string, CompiledRecipe>) {
  const visited = new Set<string>();
  const active = new Set<string>();
  for (const start of recipes) {
    if (visited.has(start.id)) continue;
    const stack: { row: CompiledRecipe; deps: Iterator<string> }[] = [];
    const push = (row: CompiledRecipe) => {
      active.add(row.id);
      stack.push({ row, deps: (row.manualSeed ? [] : row.inputs.flatMap(inputs =>
        inputs.flatMap(input => outputs.get(input) ?? []))).values() });
    };
    push(start);
    while (stack.length) {
      const top = stack.at(-1)!;
      const next = top.deps.next();
      if (next.done) {
        visited.add(top.row.id);
        active.delete(top.row.id);
        stack.pop();
      } else if (active.has(next.value)) {
        diagnostic("link", "producer-cycle", top.row.id, "consume", `Declare a manual seed for ${next.value}.`);
      } else if (!visited.has(next.value)) {
        push(rows.get(next.value)!);
      }
    }
  }
}

function addPosting(index: Map<string, string[]>, key: string, row: string) {
  const list = index.get(key);
  if (!list) index.set(key, [row]);
  else if (list.at(-1) !== row) list.push(row);
}

export function compileCatalog(rawPacks: readonly unknown[], features: ReadonlyMap<string, Feature>,
  capabilities: ReadonlyMap<string, Provider>, options: PackOptions) {
  const packs = packSet(rawPacks, features);
  const allGoods = collect(packs, "item", owner => owner.goods.filter(good => good.medium === "item"));
  for (const entry of collect(packs, "fluid", owner => owner.goods.filter(good => good.medium === "fluid"))) allGoods.set(...entry);
  const allTags = collect(packs, "tag", owner => owner.tags);
  const allMachines = collect(packs, "machine", owner => owner.machines);
  const references = collect(packs, "reference", owner => owner.references);
  const definitions = linkRows(packs, options.replacements);
  const liveRecipes = new Map<string, CompiledRecipe>();
  const outputs = new Map<string, string[]>();
  const machines = new Map<string, string[]>();
  const tiers = new Map<string, string[]>();
  const tags = new Map<string, string[]>();
  const reusable = new Map<string, string[]>();

  function good(owner: Pack, goodId: string, medium: Goods["medium"], tool: boolean) {
    const found = allGoods.get(goodId);
    if (!found || !canRead(owner, found.owner) || found.value.medium !== medium || !!found.value.reusable !== tool) {
      catalogError(owner, goodId, `Expected a declared ${tool ? "reusable " : ""}${medium} reference.`);
    }
    return found.value;
  }

  for (const { owner, value } of allGoods.values()) {
    if ((value.reusable && (value.medium !== "item" || value.legacyStock)) ||
      (value.legacyStock && value.medium !== "item")) catalogError(owner, value.id, "Invalid stock class.");
  }
  if ([...allGoods.values()].filter(entry => entry.value.legacyStock).length > 1) {
    diagnostic("link", "duplicate-stock", "wood", "legacyStock", "Use a single legacy wood alias.");
  }
  for (const { owner, value } of allTags.values()) {
    if (new Set(value.members).size !== value.members.length) catalogError(owner, value.id, "Tag has duplicate members.");
    for (const member of value.members) {
      const entry = allGoods.get(member);
      if (!entry || !canRead(owner, entry.owner) || entry.value.medium !== value.medium) {
        catalogError(owner, value.id, `Tag contains an unavailable or mixed-medium member ${member}.`);
      }
    }
  }
  for (const { owner, value } of allMachines.values()) {
    const pattern = value.pattern;
    if (pattern && (pattern.some(layer => layer.length !== pattern[0].length) ||
      pattern.join("").split("C").length !== 2)) catalogError(owner, value.id, "Use a rectangular design with one controller.");
  }

  function members(owner: Pack, selector: Recipe["consume"][number]["match"], medium: Tag["medium"], tool: boolean) {
    if ("item" in selector) return [good(owner, selector.item, medium, tool).id];
    const found = allTags.get(selector.tag);
    if (!found || !canRead(owner, found.owner) || found.value.medium !== medium) {
      catalogError(owner, selector.tag, `Use a declared ${medium} tag.`);
    }
    return [...found.value.members].sort(compare).map(member => good(found.owner, member, medium, tool).id);
  }

  for (const { value, owner } of [...definitions.values()].sort((a, b) => byId(a.value, b.value))) {
    const { id, template, machine, conditions, tier } = value;
    const machineRecord = allMachines.get(machine);
    if (!machineRecord || !canRead(owner, machineRecord.owner) || tier > machineRecord.value.tier) {
      catalogError(owner, id, `Use a declared machine at tier ${tier} or above.`);
    }
    const capability = (ref: Recipe["template"], kind: Provider["kind"]) => {
      const provider = capabilities.get(keyOf(ref));
      if (!provider || provider.kind !== kind || !owner.features.some(dep => dep.id === provider.provider)) {
        catalogError(owner, id, `Declare an installed provider for ${keyOf(ref)}.`);
      }
      return provider;
    };
    const { id: rowId, ...body } = value;
    decode(capability(template, "template").validator, body, owner.id, rowId);
    if (template.id === "base:template/source" && (value.ticks < 2 || value.produce.some(out =>
      Number(good(owner, out.key, out.medium, false).capacity) > 10_000))) {
      catalogError(owner, id, "Sources require a minimum two-tick interval and bounded output storage.");
    }
    const inputs = value.consume.map(line => {
      const eligible = members(owner, line.match, line.medium, false);
      if (line.pin && !eligible.includes(line.pin)) catalogError(owner, id, `Unknown pinned input ${line.pin}.`);
      if ("tag" in line.match) addPosting(tags, line.match.tag, id);
      return line.pin ? [line.pin] : eligible;
    });
    const sockets = value.require.map(line => {
      if ((line.wear && (line.mode !== "exclusive" || line.program)) || (line.program && !line.program.includes(":program/"))) {
        catalogError(owner, id, "Only exclusive, unprogrammed durable tools can claim wear.");
      }
      if ("tag" in line.match) addPosting(tags, line.match.tag, id);
      const eligible = members(owner, line.match, "item", true);
      for (const item of eligible) addPosting(reusable, item, id);
      return eligible;
    });
    const checks = [...conditions].sort((a, b) => compare(keyOf(a.kind), keyOf(b.kind))).map(use => {
      const hook = capability(use.kind, "condition");
      return hook.compile!(decode(hook.validator, use.params, owner.id, `${id}.conditions.${use.kind.id}`));
    });
    const outputAmounts = new Map<string, number>();
    for (const out of value.produce) {
      const item = good(owner, out.key, out.medium, false);
      const total = (outputAmounts.get(out.key) ?? 0) + Number(out.units);
      if (total > Number(item.capacity)) catalogError(owner, id, `Batch exceeds capacity for ${out.key}.`);
      outputAmounts.set(out.key, total);
      addPosting(outputs, out.key, id);
    }
    addPosting(machines, machine, id);
    addPosting(tiers, String(tier), id);
    liveRecipes.set(id, immutable({ ...value, inputs, sockets, checks }));
  }
  checkCycles(liveRecipes.values(), outputs, liveRecipes);

  const index = <T>(records: Map<string, { value: T }>) => indexView(new Map([...records].sort(([a], [b]) => compare(a, b))
    .map(([recordId, { value }]) => [recordId, immutable(value)])));
  const postings = (records: Map<string, string[]>) => indexView(new Map([...records]
    .map(([key, values]) => [key, Object.freeze(values)])));
  const key = digest(packs.map(owner => ({
    ...owner, goods: owner.goods.sort(byId), tags: owner.tags.sort(byId),
    machines: owner.machines.sort(byId), recipes: owner.recipes.sort(byId), variants: owner.variants.sort(byId),
    references: owner.references.sort(byId), features: owner.features.sort(byId), requires: owner.requires.sort(byId),
    overrides: owner.overrides.sort((a, b) => compare(a.target, b.target))
  })));
  return Object.freeze({ key, goods: index(allGoods), machines: index(allMachines), recipes: indexView(liveRecipes),
    references: index(references), byOutput: postings(outputs), byMachine: postings(machines), byTier: postings(tiers),
    byTag: postings(tags), byReusable: postings(reusable) });
}

export type Catalog = ReturnType<typeof compileCatalog>;
export type { CompiledRecipe, Goods, Machine };
