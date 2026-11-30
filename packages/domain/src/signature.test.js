import { FEEDS, FOODS, PAINTS, SIGNATURE_GAMES, feedGame, mixPaints, mixerGame, recipeFor, signatureGame, signatureOpen } from "./index.js";
import { rng } from "./random.js";
import mixing from "../../content/src/units/colours/mixing-colours.json" with { type: "json" };

describe("GAM-08 subject games", () => {
  test("each subject game opens once every lesson of its unit is played", () => {
    const g = signatureGame("mixer");
    expect(g).toMatchObject({ subject: "colours", unit: "mixing-colours" });
    const ids = mixing.lessons.map((l) => l.id);
    expect(signatureOpen(g, mixing, {})).toBe(false);
    expect(signatureOpen(g, mixing, { [ids[0]]: 2 })).toBe(false);
    expect(signatureOpen(g, mixing, Object.fromEntries(ids.map((id) => [id, 1])))).toBe(true);
    expect(signatureOpen(g, null, {})).toBe(false);
    expect(new Set(SIGNATURE_GAMES.map((x) => x.subject)).size).toBe(SIGNATURE_GAMES.length); // one per subject
  });

  test("colour mixer: the primaries make the secondaries, and white makes them light", () => {
    expect(mixPaints("red", "yellow")).toBe("orange");
    expect(mixPaints("blue", "yellow")).toBe("green");
    expect(mixPaints("blue", "red")).toBe("purple");
    expect(mixPaints("red", "white")).toBe("pink");
    expect(mixPaints("red", "red")).toBe("red");
    expect(recipeFor("green")).toEqual(["yellow", "blue"]);
    for (const band of ["seedling", "sprout", "explorer", "voyager"]) {
      const g = mixerGame(band, rng(3));
      for (const target of g.targets) {
        const [a, b] = recipeFor(target);
        expect(g.pots).toContain(a); // every colour can be made from the pots
        expect(g.pots).toContain(b);
        expect(PAINTS[target]).toBeTruthy();
      }
    }
    expect(mixerGame("seedling", rng(1)).targets).toHaveLength(3);
    expect(mixerGame("explorer", rng(1)).targets).toHaveLength(5);
  });

  test("feed the animal: exactly one food on offer is one the animal eats", () => {
    for (const f of FEEDS) {
      expect(f.eats).toContain(f.food);
      for (const food of f.eats) expect(FOODS[food]).toBeTruthy();
    }
    for (let seed = 1; seed <= 40; seed++) {
      const game = feedGame("explorer", rng(seed));
      expect(game).toHaveLength(6);
      for (const a of game) {
        expect(a.foods).toHaveLength(3);
        expect(new Set(a.foods.map((f) => f.food)).size).toBe(3);
        // a hen is never offered worms as a "wrong" answer
        expect(a.foods.filter((f) => a.eats.includes(f.food)).map((f) => f.food)).toEqual([a.food]);
      }
    }
  });
});
