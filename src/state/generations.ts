import { createHost } from "../engine/next/host";
import type { Profile } from "../engine/next/profile";
import { register, type Command, type Module } from "../engine/next/registry";

function manifest(modules: readonly Module[]) {
  return JSON.stringify(register(modules).map(module => [module.id, module.revision]));
}

export function generations(initial: Profile, modules: readonly Module[]) {
  const required = manifest(modules);
  let active = { sequence: 0, bytes: JSON.stringify(initial) };

  function open(installed: readonly Module[]) {
    if (manifest(installed) !== required) throw Error("module mismatch");
    const dispatch = createHost(installed);
    let current = active;
    const read = (): Profile => JSON.parse(current.bytes);

    function send(sequence: number, command: Command, interrupt?: "before" | "after") {
      if (current !== active) throw Error("stale writer");
      if (!Number.isSafeInteger(sequence) || sequence < 1 || sequence > current.sequence + 1) {
        throw Error("invalid sequence");
      }
      if (sequence <= current.sequence) return read();
      const { state } = dispatch(read(), command);
      const next = { sequence, bytes: JSON.stringify(state) };
      if (interrupt === "before") throw Error("interrupted before commit");
      active = next;
      if (interrupt === "after") throw Error("interrupted after commit");
      current = next;
      return read();
    }

    return { read, send };
  }

  return { open };
}
