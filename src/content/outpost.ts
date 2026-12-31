import works from "./laminator/works.json";
import parallel from "./laminator/parallel.json";

export const packs = [works, parallel] as const;
export const outpostLayout = {
  machines: [
    { id: "bench", definition: "dawn:machine/bench" },
    { id: "drip", definition: "dawn:machine/drip" },
    { id: "laminator", definition: "dawn:machine/laminator" }
  ],
  units: [{ id: "winding-key", item: "dawn:item/key", program: "dawn:program/winding" }]
};
