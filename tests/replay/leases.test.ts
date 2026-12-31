import { expect, test } from "vitest";
import { startOutpost } from "../../src/state/outpost";

test("exclusive wait, tick-2 reload and repeated tick-8 reload preserve the installed circuit", () => {
  const game = startOutpost(0);
  for (let i = 0; i < 8; i++) game.send({ kind: "gather", sourceId: "forest-wood" });
  game.send({ kind: "socket", unit: "winding-key", machine: "laminator" });
  game.send({ kind: "configure", power: 12, pressure: 3 });
  game.accept(game.quote("dawn:recipe/winding"), "a");
  game.accept(game.quote("dawn:recipe/winding"), "b");
  game.advance(2000);
  const resumed = startOutpost(2000, game.bytes());
  expect(resumed.bytes()).toBe(game.bytes());
  game.advance(12000);
  resumed.advance(12000);
  expect(resumed.bytes()).toBe(game.bytes());
  expect(resumed.state.inventory["dawn:item/winding"]).toBe("2");
  expect(resumed.state.workshop?.units["winding-key"].machine).toBe("laminator");
  expect(startOutpost(12000, resumed.bytes()).bytes()).toBe(resumed.bytes());
});
