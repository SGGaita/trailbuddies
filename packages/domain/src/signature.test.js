import { CLOTHES, TANGRAMS, WEATHERS, fitShape, tangramGame, wearGame, DAY, FEEDS, FOODS, PAINTS, PLANETS, ladderGame, placeNext, planetsGame, SIGNATURE_GAMES, feedGame, mixPaints, mixerGame, recipeFor, signatureGame, signatureOpen } from "./index.js";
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

  test("putting things in order: only the next one goes in", () => {
    const order = ["a", "b", "c"];
    expect(placeNext(order, [], "a")).toEqual(["a"]);
    expect(placeNext(order, ["a"], "c")).toEqual(["a"]); // not yet
    expect(placeNext(order, ["a"], "b")).toEqual(["a", "b"]);
  });

  test("planet line-up: planets from the Sun, as many as the band", () => {
    expect(PLANETS.map((p) => p.id)).toEqual(["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"]);
    expect(planetsGame("seedling", rng(1)).order.map((p) => p.id)).toEqual(["mercury", "venus", "earth", "mars"]);
    const g = planetsGame("explorer", rng(2));
    expect(g.order).toHaveLength(8);
    expect([...g.tray].sort((a, b) => a.id.localeCompare(b.id))).toEqual([...g.order].sort((a, b) => a.id.localeCompare(b.id)));
  });

  test("timeline ladder: a day in its real order, from waking up to bed", () => {
    for (const [band, n] of [["seedling", 4], ["sprout", 6], ["explorer", 8]]) {
      const g = ladderGame(band, rng(5));
      expect(g.order).toHaveLength(n);
      expect(g.order[0].id).toBe("wake");
      expect(g.order[n - 1].id).toBe("bed");
      const idx = g.order.map((x) => DAY.indexOf(x));
      expect(idx).toEqual([...idx].sort((a, b) => a - b));
      expect(g.times).toBe(band === "explorer");
    }
  });

  test("what to wear: enough clothes suit each day, and nothing that suits it is marked wrong", () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const band of ["seedling", "sprout", "explorer"]) {
        const game = wearGame(band, rng(seed));
        expect(game).toHaveLength(band === "explorer" ? 4 : 3);
        for (const day of game) {
          expect(WEATHERS[day.weather]).toBeTruthy();
          const fits = day.tray.filter((c) => c.weathers.includes(day.weather));
          expect(fits.length).toBeGreaterThanOrEqual(day.need);
          expect(day.tray.length).toBe(6);
          expect(new Set(day.tray.map((c) => c.id)).size).toBe(6);
        }
      }
    expect(CLOTHES.find((c) => c.id === "coat").weathers).toEqual(["rainy", "cold"]);
  });

  test("tangram: the tray has every shape a picture needs; a shape fills the next empty piece", () => {
    for (const pic of TANGRAMS) for (const p of pic.pieces) expect(p.x + p.w).toBeLessThanOrEqual(100);
    for (let seed = 1; seed <= 20; seed++) {
      const game = tangramGame("seedling", rng(seed));
      expect(game).toHaveLength(3);
      for (const pic of game) {
        expect(pic.pieces.length).toBeLessThanOrEqual(3);
        for (const p of pic.pieces) expect(pic.tray).toContain(p.shape);
        expect(pic.tray.length).toBe(new Set(pic.pieces.map((p) => p.shape)).size + 1);
      }
    }
    expect(tangramGame("explorer", rng(1))).toHaveLength(4);
    const rocket = TANGRAMS.find((p) => p.id === "rocket");
    expect(fitShape(rocket, [], "triangle")).toBe(1);
    expect(fitShape(rocket, [1], "triangle")).toBe(3);
    expect(fitShape(rocket, [1, 3, 4], "triangle")).toBe(-1);
    expect(fitShape(rocket, [], "star")).toBe(-1);
  });
});
