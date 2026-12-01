import { buildLesson, buildTrophy, rng } from "@trailbuddies/domain";
import { ALL_UNITS } from "./units/all.js";
import { withVariant } from "./index.js";

// CNT-06: a unit with variants (My seasons) plays as each of them too.
const PLAYABLE = ALL_UNITS.flatMap((u) => [
  u,
  ...Object.keys(u.variants || {}).map((seasons) => ({ ...withVariant(u, { seasons }), id: `${u.id}@${seasons}` })),
]);

// Every lesson of every unit can be generated at every level, and no exercise quietly turns
// into a different type because the unit lacks what it needs (numbers, letters, words, groups).
describe("every unit plays", () => {
  for (const unit of PLAYABLE) {
    test(unit.id, () => {
      for (let li = 0; li < unit.lessons.length; li++) {
        const wanted = unit.lessons[li].exercises.map((e) => e.type);
        for (const level of [1, 2, 3])
          for (let seed = 1; seed <= 12; seed++) {
            const lesson = buildLesson(unit, li, { level, band: unit.band, r: rng(seed * 31 + level) });
            const got = lesson.steps.filter((s) => s.type !== "intro").map((s) => s.type);
            expect(got).toEqual(wanted);
            for (const s of lesson.steps)
              if (s.options && s.type !== "odd-one-out") expect(s.options.length).toBeGreaterThan(0);
          }
      }
      for (let seed = 1; seed <= 5; seed++)
        expect(buildTrophy(unit, { level: 2, band: unit.band, r: rng(seed) }).steps).toHaveLength(6);
    });
  }

  test("item ids are unique across units (mastery is kept per item)", () => {
    const seen = new Map();
    for (const u of ALL_UNITS)
      for (const it of [u.items, ...Object.values(u.variants || {}).map((v) => v.items)].flat()) {
        expect(seen.get(it.id) ?? u.id).toBe(u.id);
        seen.set(it.id, u.id);
      }
  });

  test("Feelings Trail keeps its basket counts and speaks the scenario clues", () => {
    const unit = ALL_UNITS.find((u) => u.id === "meet-the-feelings");
    const plan = (index, level) => buildLesson(unit, index, { level, band: unit.band, r: rng(17) });
    for (const level of [1, 2, 3]) {
      const little = plan(1, level).steps.find((step) => step.type === "sort");
      const big = plan(2, level).steps.find((step) => step.type === "sort");
      expect(little.bins).toHaveLength(3);
      expect(big.bins).toHaveLength(5);
      expect(new Set(big.items.map((item) => item.bin))).toEqual(new Set(big.bins.map((bin) => bin.id)));
      const story = plan(3, level).steps.find((step) => step.type === "clue-tap");
      expect(story.prompt).toBe(story.target.clue);
      expect(story.say).toBe(story.prompt);
      expect(story.options).toContain(story.target);
    }
  });
});
