import { canRace, raceBins, raceFall, raceLength, raceRound, raceStep } from "./games.js";
import { rng } from "./random.js";
import animals from "../../content/src/units/animals/where-animals-live.json" with { type: "json" };
import counting from "../../content/src/units/numbers/counting-1-5.json" with { type: "json" };

describe("GAM-06 sorting race", () => {
  test("only units whose items sort into two or more homes can race", () => {
    expect(canRace(animals)).toBe(true);
    expect(raceBins(animals).map((b) => b.id)).toEqual(["land", "water", "air"]);
    expect(canRace(counting)).toBe(false);
  });

  test("a round has baskets by band and a queue of items that belong in them", () => {
    const seed = raceRound(animals, "seedling", rng(1));
    expect(seed.bins).toHaveLength(2);
    expect(seed.queue).toHaveLength(raceLength("seedling"));
    const sprout = raceRound(animals, "sprout", rng(2));
    expect(sprout.bins).toHaveLength(3);
    expect(sprout.queue).toHaveLength(12);
    for (const { queue, bins } of [seed, sprout]) {
      const ids = bins.map((b) => b.id);
      for (const q of queue) {
        expect(ids).toContain(q.bin);
        expect(q.item.tags).toContain(q.bin);
      }
      for (let i = 1; i < queue.length; i++) expect(queue[i].item.id).not.toBe(queue[i - 1].item.id);
      expect(new Set(queue.map((q) => q.key)).size).toBe(queue.length);
    }
  });

  test("speed increases gently with right sorts, to a floor; misses slow it and never end the race", () => {
    expect(raceFall("seedling", 0)).toBe(9000);
    expect(raceFall("seedling", 1)).toBeLessThan(9000);
    expect(raceFall("seedling", 1)).toBeGreaterThan(8000); // gently
    expect(raceFall("seedling", 50)).toBe(5500);
    expect(raceFall("explorer", 0)).toBeLessThan(raceFall("sprout", 0));
    let s = { done: 0, misses: 0, pace: 0 };
    s = raceStep(s, true);
    s = raceStep(s, true);
    expect(s).toEqual({ done: 2, misses: 0, pace: 2 });
    s = raceStep(s, false);
    expect(s).toEqual({ done: 2, misses: 1, pace: 1 });
    for (let i = 0; i < 20; i++) s = raceStep(s, false);
    expect(s.pace).toBe(0);
    expect(s.done).toBe(2); // nothing is taken away, and nothing ends
  });
});
