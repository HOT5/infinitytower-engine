import { expect, test } from "vitest";
import { createRng, nextRng, rollDecimal, rollInt } from "../../src/engine/rng";
import { d } from "../../src/lib/decimal";

test("pinned Steam and paused mining vectors", () => {
  const start = createRng("steam-0");
  const first = nextRng(start);
  expect(first).toEqual({ value: 0.607038103044033, rng: { seed: "steam-0", counter: 1 } });
  expect(nextRng(first.rng).value).toBe(0.7793960783164948);
  expect(nextRng({ seed: "v21-fixture", counter: 7 }).value).toBe(0.43062749435193837);
  expect(rollInt(start, 1, 6).value).toBe(4);
  expect(rollDecimal(start, d(0), d(10)).value.toString()).toBe("6");
});
