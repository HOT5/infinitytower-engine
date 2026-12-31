import { z } from "zod";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { quantity } from "./stock";
import type { Catalog } from "./catalog";
import type { Module } from "./registry";

export const LIMIT = 1_000_000_000_000;
export const id = z.string().max(128).regex(/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)+$/);
export const localId = z.string().max(64).regex(/^[a-z0-9][a-z0-9-]*$/)
  .refine(value => !Object.hasOwn(Object.prototype, value) && value !== "prototype");
export const text = z.string().trim().min(1).max(128);
export const nat = z.int().min(0).max(LIMIT);
export const positive = nat.min(1);
export const amount = z.string().regex(/^[1-9][0-9]{0,12}$/).refine(value =>
  Number(value) <= LIMIT && quantity(value).toString() === value);
export const ref = z.strictObject({ id, major: positive });
export const dependency = z.strictObject({ id, range: z.string().min(1) });
export const medium = z.enum(["item", "fluid"]);
export const match = z.union([z.strictObject({ item: id }), z.strictObject({ tag: id })]);
export const access = z.enum(["shared", "exclusive"]);
export const digestString = z.string().regex(/^[a-f0-9]{64}$/);

export type Ref = z.infer<typeof ref>;
export type Dependency = z.infer<typeof dependency>;
export type MachineView = Readonly<{ tier: number; pressure: number }>;

export interface Blocker {
  code: string;
  detail: string;
  wakeOn: readonly string[];
}

export interface Capability {
  ref: Ref;
  kind: "template" | "condition";
  schema: Ref;
  validator: z.ZodType;
  label: string;
  reads: readonly string[];
  compile?: (raw: unknown) => (view: MachineView) => Blocker | undefined;
}

export interface Feature {
  id: string;
  release: string;
  host: string;
  stateVersion: number;
  requires: readonly Dependency[];
  optional?: readonly Dependency[];
  bridge?: readonly string[];
  capabilities: readonly Capability[];
  modules?: (catalog: Catalog) => readonly Module[];
  label: string;
}

export function condition<T extends z.ZodType>(
  metadata: Omit<Capability, "kind" | "validator" | "compile">,
  schema: T,
  check: (view: MachineView, params: z.output<T>) => Blocker | undefined
): Capability {
  return {
    ...metadata, kind: "condition", validator: schema,
    compile(raw) {
      const params = immutable(schema.parse(raw));
      return view => check(view, params);
    }
  };
}

export function block(code: string, detail: string, ...wakeOn: string[]): Blocker {
  return { code, detail, wakeOn };
}

export function diagnostic(stage: string, code: string, owner: string, field: string, detail: string): never {
  throw Error(`${stage} ${code} ${owner} ${field}: ${detail}`);
}

export function decode<T extends z.ZodType>(schema: T, raw: unknown, owner: string, field = "", stage = "pack"): z.output<T> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    diagnostic(stage, "invalid-schema", owner, [field, ...issue.path].filter(value => value !== "").join("."), issue.message);
  }
  return parsed.data;
}

export const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export const byId = <T extends { id: string }>(a: T, b: T) => compare(a.id, b.id);
export const keyOf = ({ id, major }: Ref) => `${id}@${major}`;
export const namespace = (value: string) => value.split(":")[0];

export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).filter(([, field]) => field !== undefined).sort(([a], [b]) => compare(a, b));
    return `{${entries.map(([key, field]) => `${JSON.stringify(key)}:${canonical(field)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function digest(value: unknown) {
  return bytesToHex(sha256(new TextEncoder().encode(canonical(value))));
}

export function immutable<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const field of Object.values(value)) immutable(field);
    Object.freeze(value);
  }
  return value;
}

export function indexView<K, V>(index: Map<K, V>) {
  return Object.freeze({ get: (key: K) => index.get(key), has: (key: K) => index.has(key), size: index.size,
    values: () => index.values(), keys: () => index.keys() });
}
