import { z } from "zod";
import { block, condition, nat, type Feature } from "../../feature-contract";
import { manifest } from "./manifest";

export default {
  ...manifest,
  capabilities: [condition({
    ref: { id: "dawn:condition/pressure", major: 1 },
    schema: { id: "dawn:schema/pressure", major: 1 },
    label: "Minimum chamber pressure", reads: ["pressure"]
  }, z.strictObject({ min: nat.max(10) }), (view, { min }) =>
    view.pressure >= min ? undefined : block("low-pressure", `Raise chamber pressure to ${min}.`, "pressure"))]
} satisfies Feature;
