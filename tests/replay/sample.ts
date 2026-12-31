import { builtins, createProfile } from "../../src/engine/next/builtins";
import { withPress } from "../../src/engine/next/orders";
import { generations } from "../../src/state/generations";

const modules = withPress(builtins);
const gather = { kind: "gather", sourceId: "forest-wood", nowMs: 0 } as const;
const order = { kind: "order", output: "fixture:brace", requestId: "one", nowMs: 0 } as const;
const samples: number[] = [];
for (let i = 0; i < 1100; i++) {
  const started = performance.now();
  const store = generations(createProfile(0), modules);
  const writer = store.open(modules);
  writer.send(1, gather);
  writer.send(2, gather);
  writer.send(3, order);
  writer.send(4, { kind: "advance", nowMs: 1000 });
  const reader = store.open(modules);
  const end = reader.send(5, { kind: "advance", nowMs: 3000 });
  if (end.inventory["fixture:brace"] !== "1" || end.order?.completed !== 1) throw Error("replay failed");
  if (i >= 100) samples.push(performance.now() - started);
}
samples.sort((a, b) => a - b);
console.log({ runs: samples.length, medianMs: (samples[499] + samples[500]) / 2, p95Ms: samples[949] });
