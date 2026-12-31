import { register, type Module, type Command } from "./registry";
import type { Profile } from "./profile";

export function createHost(modules: readonly Module[]) {
  const handlers = new Map(register(modules).map(m => [m.command, m.handle]));
  return (state: Profile, command: Command) => {
    const handle = handlers.get(command.kind);
    if (!handle || command.nowMs !== state.cursorMs) throw Error("unsupported command or time");
    return { state: handle(state, command), blockReason: null };
  };
}
