import { z } from "zod";
import { access, amount, dependency, digestString, id, localId, match, medium, nat, positive, ref, text } from "./feature-contract";

export const goods = z.strictObject({
  id, label: text, medium, capacity: amount, legacyStock: z.literal("wood").optional(), reusable: z.boolean().optional()
});
export const tag = z.strictObject({ id, medium, members: z.array(id).min(1) });
export const machine = z.strictObject({ id, label: text, tier: positive.max(32), lanes: positive.max(128), sockets: nat.max(128),
  pattern: z.array(z.string().regex(/^[CX.]{1,32}$/)).min(1).max(32).optional() });
export const consume = z.strictObject({ medium, match, units: amount, pin: id.optional() });
export const requireUnit = z.strictObject({
  match, location: z.enum(["stock", "installed"]), mode: access, program: id.optional(), wear: amount.optional()
});
export const produce = z.strictObject({ medium, key: id, units: amount });
export const conditionUse = z.strictObject({ kind: ref, params: z.unknown() });
const recipeBody = z.strictObject({
  label: text, template: ref, machine: id, tier: positive.max(32), ticks: positive.max(86400), drawPerTick: amount.or(z.literal("0")),
  consume: z.array(consume).max(32), require: z.array(requireUnit).max(16), conditions: z.array(conditionUse).max(16),
  produce: z.array(produce).min(1).max(32), replaceable: z.boolean().optional(), manualSeed: z.boolean().optional()
});
export const recipe = recipeBody.extend({ id });
export const transform = recipeBody.extend({ consume: z.array(consume).min(1).max(32) });
export const source = recipeBody.extend({ consume: z.array(consume).max(0), require: z.array(requireUnit).max(0) });
const variant = z.strictObject({ id, base: id, replace: recipeBody.partial() });
const replacement = z.strictObject({ target: id, expected: digestString, replace: recipeBody.partial() });
export const pack = z.strictObject({
  id, release: z.string(), schema: z.literal(1), features: z.array(dependency), requires: z.array(dependency),
  goods: z.array(goods), tags: z.array(tag), machines: z.array(machine),
  recipes: z.array(recipe), variants: z.array(variant), overrides: z.array(replacement),
  references: z.array(z.strictObject({ id, label: text, detail: text }))
});

export const layout = z.strictObject({
  machines: z.array(z.strictObject({ id: localId, definition: id })),
  units: z.array(z.strictObject({ id: localId, item: id, program: id.optional(), durability: nat.optional(),
    machine: localId.optional(), socket: nat.optional(), revision: nat.default(0) }))
});

export type Pack = z.infer<typeof pack>;
export type Recipe = z.infer<typeof recipe>;
export type Unit = z.infer<typeof layout>["units"][number];
