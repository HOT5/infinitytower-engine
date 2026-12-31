import type { Profile } from "./profile";

export interface Commands {
  gather: { sourceId: string };
  advance: Record<never, never>;
}
export type Command = { [K in keyof Commands]: Commands[K] & { kind: K; nowMs: number } }[keyof Commands];
export interface Module {
  id: string;
  revision?: number;
  requires: readonly string[];
  advancesTime?: boolean;
  command?: Command["kind"];
  handle?: (state: Profile, command: Command) => Profile;
}

export function register(modules: readonly Module[]) {
  const pending = new Map<string, Module>();
  const commands = new Set<string>();
  for (const module of modules) {
    if (pending.has(module.id)) throw Error(`duplicate module ${module.id}`);
    if (module.command) {
      if (!module.handle || commands.has(module.command)) throw Error(`duplicate or missing handler ${module.id}.${module.command}`);
      commands.add(module.command);
    }
    pending.set(module.id, Object.freeze({ ...module, requires: Object.freeze([...module.requires]) }));
  }
  for (const { id, requires } of modules) {
    const missing = requires.find(dep => !pending.has(dep));
    if (missing) throw Error(`missing dependency ${missing} for ${id}`);
  }
  const ordered: Module[] = [];
  while (pending.size) {
    const id = [...pending.keys()].sort().find(key =>
      pending.get(key)!.requires.every(dep => !pending.has(dep)));
    if (!id) throw Error("dependency cycle");
    ordered.push(pending.get(id)!);
    pending.delete(id);
  }
  return Object.freeze(ordered);
}
