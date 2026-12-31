import { register, type Module, type Command } from "./registry";
import type { Profile } from "./profile";

export function createHost(modules: readonly Module[]) {
  const handlers = new Map(register(modules).map(m => [m.command, m]));
  return (state: Profile, command: Command) => {
    const module = handlers.get(command.kind);
    if (!module?.handle || !Number.isSafeInteger(command.nowMs) || command.nowMs < state.cursorMs ||
        (!module.advancesTime && command.nowMs !== state.cursorMs)) throw Error("unsupported command or time");
    return { state: module.handle(state, command), blockReason: null };
  };
}
