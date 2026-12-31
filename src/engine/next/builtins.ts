import catalog from "../../content/steam.json";
import { credit } from "./stock";
import type { Module } from "./registry";

export { createProfile, reload, project } from "./profile";

export const builtins = [
  { id: "core:stock", requires: [] },
  {
    id: "steam:gather", requires: ["core:stock"], command: "gather",
    handle(state, command) {
      const { sourceId, resource, amount } = catalog.gather;
      if (command.kind !== "gather" || command.sourceId !== sourceId) throw Error("unsupported source");
      return { ...state, inventory: credit(state.inventory, resource, amount) };
    }
  }
] as const satisfies readonly Module[];

export { withPress, fixture } from "./orders";
