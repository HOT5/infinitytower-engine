import { compilePress, fixture } from "./press";
import { prepare, advance } from "./production";
import type { Module } from "./registry";

export { fixture };

declare module "./registry" {
  interface Commands {
    order: { requestId: string; output: string };
    advance: Record<never, never>;
  }
}

export function withPress(base: readonly Module[], pack = fixture): Module[] {
  const nodes = compilePress(pack);
  const { installed, power, revision } = pack;
  return [...base, {
    id: "fixture:production", requires: ["core:stock"], command: "advance", advancesTime: true,
    handle: (state, command) => advance(state, command.nowMs)
  }, {
    id: "fixture:press", revision, requires: ["fixture:production"]
  }, {
    id: "fixture:orders", requires: ["fixture:press", "fixture:production"], command: "order",
    handle(state, command) {
      if (command.kind !== "order" || command.output !== "fixture:brace" || !command.requestId ||
          !installed || !(power >= 1)) throw Error("unsupported request or unavailable press");
      if (state.order?.requestId === command.requestId) return state;
      if (state.order) throw Error("single order fixture");
      return prepare(state, { requestId: command.requestId, revision, nodes: structuredClone(nodes),
        active: 0, escrow: {}, ticksLeft: 0, completed: 0 });
    }
  }];
}
