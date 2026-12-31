import catalog from "../../content/steam.json";
import { createRng, type RngState } from "../rng";
import { inventory, quantity, type Inventory } from "./stock";

interface Power {
  generatorCount: number;
  drillCounts: Record<string, number>;
  labCount: number;
  science: string;
  labSharePercent: number;
  tapOreId: string;
  researchedIds: string[];
}

interface Fixture {
  version: number;
  state: { rng: RngState; mine: { inventory: Inventory; power: Power } };
}

function migrate(original: string) {
  const raw: Fixture = JSON.parse(original);
  if (raw.version !== 21) throw Error("expected v21");
  const { rng, mine } = raw.state;
  const { generatorCount, drillCounts, labCount, science, labSharePercent, tapOreId, researchedIds } = mine.power;
  const counts = [generatorCount, labCount, labSharePercent, rng.counter, ...Object.values(drillCounts)];
  if (counts.some(n => !Number.isSafeInteger(n) || n < 0) || labSharePercent > 100 ||
      typeof rng.seed !== "string" || typeof tapOreId !== "string" ||
      !Array.isArray(researchedIds) || researchedIds.some(id => typeof id !== "string") ||
      !mine.inventory || Array.isArray(mine.inventory) || typeof mine.inventory !== "object") {
    throw Error("invalid v21 fixture");
  }
  quantity(science);
  return {
    original,
    inventory: inventory(mine.inventory),
    legacy: { enabled: false, generatorCount, drillCounts, labCount, science,
      labSharePercent, tapOreId, researchedIds, rng }
  };
}

export function createProfile(cursorMs: number, original?: string) {
  if (!Number.isSafeInteger(cursorMs) || cursorMs < 0) throw Error("invalid time");
  return {
    cursorMs, remainderMs: 0, rng: createRng(`steam-${cursorMs}`),
    facts: Object.fromEntries(catalog.goals.map(id => [id, false])),
    counters: {}, proof: { batches: 0, ticks: 0, output: {} },
    ...(original === undefined ? { inventory: inventory() } : migrate(original))
  };
}

export interface Slices { inventory: Inventory }
export type Profile = ReturnType<typeof createProfile> & Slices;

export function project(state: Profile) {
  const { cursorMs, remainderMs, rng, inventory, facts, counters, proof } = state;
  return { cursorMs, remainderMs, rng, inventory, facts, counters, proof,
    ...("legacy" in state ? { legacy: state.legacy } : {}) };
}

export function reload(bytes: string, nowMs: number): Profile {
  const saved = JSON.parse(bytes);
  const initial = createProfile(nowMs, saved.original);
  const wood = quantity(saved.inventory.wood);
  if (wood.lt(initial.inventory.wood) || !wood.eq(wood.floor())) throw Error("invalid wood");
  const restored = { ...initial, inventory: { ...initial.inventory, wood: wood.toString() } };
  if (JSON.stringify(restored) !== bytes) throw Error("unsupported snapshot");
  return restored;
}
