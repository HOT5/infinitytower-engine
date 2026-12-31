import { z } from "zod";
import { packs, outpostLayout } from "../content/outpost";
import { createProfile } from "../engine/next/builtins";
import { candidates, stage, type Generation } from "../engine/next/discovery";
import { block, canonical, decode, digest, digestString, type Blocker, immutable } from "../engine/next/feature-contract";
import { createHost } from "../engine/next/host";
import type { Command } from "../engine/next/registry";
import { inventory, quantity } from "../engine/next/stock";
import { createWorkshop, Refused } from "../engine/next/workshop";
import { workshop, workshopSchema, type WorkshopProfile } from "../engine/next/workshop-model";
import { quote, type Quote } from "../engine/next/workshop-plan";
import { validateWorkshop } from "../engine/next/workshop-recovery";

const cursor = z.int().min(0).refine(value => value % 1000 === 0);
const profileSchema = z.strictObject({
  cursorMs: cursor, remainderMs: z.literal(0),
  rng: z.strictObject({ seed: z.string().regex(/^steam-\d+$/), counter: z.literal(0) }),
  inventory: z.record(z.string(), z.string()),
  facts: z.record(z.string(), z.literal(false)),
  counters: z.strictObject({}),
  proof: z.strictObject({ batches: z.literal(0), ticks: z.literal(0), output: z.strictObject({}) }),
  workshop: workshopSchema
});
const snapshot = z.strictObject({ version: z.literal(1), generation: digestString, layout: digestString, state: profileSchema });

type PlayerCommand = Command extends infer C ? C extends { kind: string; nowMs: number } ? Omit<C, "nowMs"> : never : never;

export class Recovery extends Error {
  constructor(readonly raw: string, cause: unknown) {
    super(cause instanceof Error ? cause.message : "The Outpost save could not be opened.", { cause });
  }
}

export function startOutpost(nowMs: number, bytes?: string, staged?: Generation, rawLayout: unknown = outpostLayout) {
  let generation: Generation;
  let state: WorkshopProfile;
  let dispatch: ReturnType<typeof createHost>;
  const layoutKey = digest(rawLayout);
  try {
    cursor.parse(nowMs);
    generation = staged ?? stage(candidates, packs);
    const { catalog } = generation;
    const initial = createWorkshop(createProfile(nowMs), catalog, rawLayout);
    state = initial;
    if (bytes !== undefined) {
      const save = decode(snapshot, JSON.parse(bytes), "Outpost", "", "recovery");
      if (save.generation !== generation.key || save.layout !== layoutKey) throw Error("Restore the compatible workshop build and packs.");
      const restored = save.state;
      const keys = new Map([...catalog.goods.values()].filter(good => !good.reusable)
        .map(good => [good.legacyStock ?? good.id, good]));
      if (canonical(restored.facts) !== canonical(initial.facts) ||
        String(Number(restored.rng.seed.slice(6))) !== restored.rng.seed.slice(6) ||
        !cursor.safeParse(Number(restored.rng.seed.slice(6))).success ||
        Number(restored.rng.seed.slice(6)) > restored.cursorMs) throw Error("Invalid profile origin.");
      for (const [key, count] of Object.entries(inventory(restored.inventory))) {
        const good = keys.get(key);
        if (!Object.hasOwn(restored.inventory, key) || (!good && (count !== "0" || !Object.hasOwn(initial.inventory, key))) ||
          (good && (!/^\d+$/.test(count) || quantity(count).gt(good.capacity)))) throw Error(`Invalid stock for ${key}.`);
      }
      validateWorkshop(restored, catalog, initial.workshop);
      state = immutable(restored);
    }
    dispatch = createHost(generation.modules);
  } catch (cause) {
    if (bytes !== undefined) throw new Recovery(bytes, cause);
    throw cause;
  }

  state = immutable(state);
  function send(command: PlayerCommand, commit?: (next: string) => void): Blocker | undefined {
    return route({ ...command, nowMs: state.cursorMs }, commit);
  }

  function save(current: WorkshopProfile) {
    return canonical({ version: 1, generation: generation.key, layout: layoutKey, state: current });
  }

  function route(command: Command, commit?: (next: string) => void) {
    try {
      const next = workshop(dispatch(state, command).state);
      if (next !== state) {
        commit?.(save(next));
        state = immutable(next);
      }
    } catch (error) {
      if (error instanceof Refused) return error.blocker;
      throw error;
    }
  }

  const session = {
    generation,
    get state() { return state; },
    bytes: () => save(state),
    quote: (recipe: string, batches = 1) => quote(state, generation.catalog, recipe, batches),
    accept: (offer: Quote, requestId: string, commit?: (next: string) => void) => offer.nodes.length
      ? send({ kind: "accept", recipe: offer.recipe, batches: offer.batches, revision: offer.revision, clock: offer.clock, requestId }, commit)
      : offer.blocker ?? block("invalid-order", "Quote a complete order first."),
    send,
    advance: (nowMs: number, commit?: (next: string) => void) =>
      route({ kind: "advance", nowMs: cursor.parse(nowMs) }, commit)
  };
  return session;
}

export type Outpost = ReturnType<typeof startOutpost>;
