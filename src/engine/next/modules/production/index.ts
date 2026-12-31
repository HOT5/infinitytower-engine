import type { Feature } from "../../feature-contract";
import { source, transform } from "../../pack-schema";
import { workshopModules } from "../../workshop";

export default {
  id: "base:feature/production", release: "1.0.0", host: "^1.0.0", stateVersion: 1,
  label: "Timed workshop orders",
  requires: [{ id: "base:feature/stock", range: "^1.0.0" }],
  modules: catalog => workshopModules(catalog, ["base:feature/production"]),
  capabilities: [
    { ref: { id: "base:template/transform", major: 1 }, kind: "template",
      schema: { id: "base:schema/transform", major: 1 }, validator: transform, label: "Transfer inputs to outputs", reads: [] },
    { ref: { id: "base:template/source", major: 1 }, kind: "template",
      schema: { id: "base:schema/source", major: 1 }, validator: source, label: "Gather at a bounded station", reads: [] }
  ]
} satisfies Feature;
