import { satisfies, valid, validRange } from "semver";
import { z } from "zod";
import { behaviorDigest, featureEntries } from "./builtins";
import { compileCatalog, type PackOptions } from "./catalog";
import { register } from "./registry";
import { byId, compare, decode, dependency, diagnostic, digest, id, indexView, keyOf, namespace,
  positive, ref, text, type Capability, type Feature } from "./feature-contract";

export const candidates: readonly Feature[] = featureEntries;
const hostVersion = "1.0.0";
const manifest = z.strictObject({
  id, release: z.string(), host: z.string(), stateVersion: positive,
  requires: z.array(dependency), optional: z.array(dependency).optional(),
  bridge: z.array(id).optional(), capabilities: z.array(z.unknown()), label: text,
  modules: z.custom<Feature["modules"]>(value => typeof value === "function").optional()
});

function resolveFeatures(features: readonly Feature[]) {
  const available = new Map<string, Feature>();
  for (const entry of [...features].sort(byId)) {
    decode(manifest, entry, entry.id, "", "feature");
    if (!entry.id.includes(":feature/") || available.has(entry.id)) {
      diagnostic("feature", "duplicate-or-invalid-id", entry.id, "id", "Use a unique feature ID.");
    }
    if (!valid(entry.release) || !satisfies(hostVersion, entry.host)) {
      diagnostic("feature", "version-mismatch", entry.id, "host", `Expected API compatible with ${hostVersion}; received ${entry.host}.`);
    }
    available.set(entry.id, entry);
  }

  for (const entry of available.values()) {
    const seen = new Set<string>();
    for (const dep of [...entry.requires, ...entry.optional ?? []]) {
      const provider = available.get(dep.id);
      if (seen.has(dep.id) || !validRange(dep.range) || (provider && !satisfies(provider.release, dep.range))) {
        diagnostic("feature", "version-or-dependency", entry.id, "requires", `Expected ${dep.id} ${dep.range}; found ${provider?.release ?? "absent"}.`);
      }
      seen.add(dep.id);
    }
    if (entry.bridge?.some(dep => !entry.optional?.some(option => option.id === dep))) {
      diagnostic("feature", "invalid-bridge", entry.id, "bridge", "Declare bridge providers as optional dependencies.");
    }
  }

  const enabled = new Map(available);
  const inactive = new Map<string, string>();
  let removed = true;
  while (removed) {
    removed = false;
    for (const [featureId, entry] of enabled) {
      const absent = entry.bridge?.find(dep => !enabled.has(dep));
      if (absent) {
        enabled.delete(featureId);
        inactive.set(featureId, `Optional provider ${absent} is absent.`);
        removed = true;
      }
    }
  }

  const ordered: Feature[] = [];
  const followers = new Map<string, string[]>();
  const remaining = new Map<string, Set<string>>();
  for (const entry of enabled.values()) {
    const required = new Set(entry.requires.map(dep => dep.id));
    for (const dep of required) {
      if (!enabled.has(dep)) diagnostic("feature", "missing-provider", entry.id, "requires", `Install ${dep}.`);
    }
    for (const dep of entry.optional ?? []) if (enabled.has(dep.id)) required.add(dep.id);
    remaining.set(entry.id, required);
    for (const dep of required) {
      const neighbors = followers.get(dep) ?? [];
      neighbors.push(entry.id);
      followers.set(dep, neighbors);
    }
  }

  const ready = [...remaining].filter(([, deps]) => !deps.size).map(([featureId]) => featureId).sort(compare);
  while (ready.length) {
    const featureId = ready.shift()!;
    ordered.push(enabled.get(featureId)!);
    remaining.delete(featureId);
    for (const consumer of followers.get(featureId) ?? []) {
      const deps = remaining.get(consumer)!;
      deps.delete(featureId);
      if (!deps.size) ready.push(consumer);
    }
    ready.sort(compare);
  }
  if (remaining.size) {
    const path: string[] = [];
    let cursor = [...remaining.keys()].sort(compare)[0];
    while (!path.includes(cursor)) {
      path.push(cursor);
      cursor = [...remaining.get(cursor)!].sort(compare)[0];
    }
    diagnostic("feature", "cycle", cursor, "requires", [...path.slice(path.indexOf(cursor)), cursor].join(" -> "));
  }
  return { ordered, inactive };
}

export function stage(features: readonly Feature[], rawPacks: readonly unknown[], options: PackOptions = {}) {
  const { ordered, inactive } = resolveFeatures(features);
  const capabilities = new Map<string, Capability & { provider: string; release: string }>();
  const schemas = new Set<string>();
  for (const feature of ordered) {
    for (const cap of [...feature.capabilities].sort((a, b) => compare(keyOf(a.ref), keyOf(b.ref)))) {
      decode(ref, cap.ref, feature.id, "capability", "feature");
      decode(ref, cap.schema, feature.id, "schema", "feature");
      const key = keyOf(cap.ref);
      const schemaKey = keyOf(cap.schema);
      if (namespace(cap.ref.id) !== namespace(feature.id) || namespace(cap.schema.id) !== namespace(feature.id) ||
        !cap.schema.id.includes(":schema/") || capabilities.has(key) || schemas.has(schemaKey) ||
        !cap.validator?.safeParse || (cap.kind === "condition" && !cap.compile) ||
        !cap.ref.id.includes(`:${cap.kind}/`)) {
        diagnostic("feature", "schema-owner-or-conflict", feature.id, key, `Check provider ownership and schema ${schemaKey}.`);
      }
      schemas.add(schemaKey);
      capabilities.set(key, Object.freeze({ ...cap, ref: Object.freeze({ ...cap.ref }), schema: Object.freeze({ ...cap.schema }),
        reads: Object.freeze([...cap.reads]), provider: feature.id, release: feature.release }));
    }
  }
  const enabled = new Map(ordered.map(feature => [feature.id, feature]));
  const catalog = compileCatalog(rawPacks, enabled, capabilities, options);
  const modules = register(ordered.flatMap(feature => [
    { id: feature.id, requires: [...feature.requires, ...feature.optional ?? []].filter(dep => enabled.has(dep.id)).map(dep => dep.id) },
    ...feature.modules?.(catalog) ?? []
  ]));
  const report = [...ordered.map(feature => ({ id: feature.id, release: feature.release, stateVersion: feature.stateVersion,
    label: feature.label, enabled: true, reason: null })), ...features.filter(feature => inactive.has(feature.id)).sort(byId)
    .map(feature => ({ id: feature.id, release: feature.release, stateVersion: feature.stateVersion,
      label: feature.label, enabled: false, reason: inactive.get(feature.id)! }))];
  const schemaLock = [...capabilities.values()].map(({ provider, ref, schema }) => [provider, ref, schema]);
  const key = digest([behaviorDigest, catalog.key, report, schemaLock]);
  const metadata = new Map([...capabilities].map(([key, { ref, release, kind, schema, label, reads, provider }]) =>
    [key, Object.freeze({ ref, release, kind, schema, label, reads, provider })]));
  return Object.freeze({ key, features: Object.freeze(report.map(entry => Object.freeze(entry))),
    capabilities: indexView(metadata), catalog, modules });
}

export type Generation = ReturnType<typeof stage>;
