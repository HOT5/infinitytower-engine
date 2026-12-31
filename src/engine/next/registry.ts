import type { Profile } from "./profile";

export type Command = { kind: "gather"; sourceId: string; nowMs: number };
export interface Module {
  id: string;
  requires: readonly string[];
  command?: Command["kind"];
  handle?: (state: Profile, command: Command) => Profile;
}

export function register(modules: readonly Module[]) {
  const pending = new Map<string, Module>();
  const commands = new Set<string>();
  for (const module of modules) {
    if (pending.has(module.id)) throw Error("duplicate module");
    if (module.command) {
      if (!module.handle || commands.has(module.command)) throw Error("duplicate or missing handler");
      commands.add(module.command);
    }
    pending.set(module.id, Object.freeze({ ...module, requires: Object.freeze([...module.requires]) }));
  }
  for (const { requires } of modules) {
    if (requires.some(id => !pending.has(id))) throw Error("missing dependency");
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
