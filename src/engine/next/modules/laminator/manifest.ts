import type { Feature } from "../../feature-contract";

export const manifest = {
  id: "dawn:feature/laminator", release: "1.1.0", host: "^1.0.0", stateVersion: 1,
  label: "Laminator pressure control",
  requires: [{ id: "base:feature/production", range: "^1.0.0" }, { id: "base:feature/stock", range: "^1.0.0" }]
} satisfies Omit<Feature, "capabilities">;
