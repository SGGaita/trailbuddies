import { QUIZ_LENGTH, bestQuiz, canQuiz, quizGame, quizUnits, unitDone } from "./index.js";
import { rng } from "./random.js";
import animals from "../../content/src/units/animals/where-animals-live.json" with { type: "json" };
import colours from "../../content/src/units/colours/red-yellow-blue.json" with { type: "json" };
import counting from "../../content/src/units/numbers/counting-1-5.json" with { type: "json" };
import letters from "../../content/src/units/language/letters-a-e.json" with { type: "json" };

const all = [animals, colours, counting, letters];
const finished = (...units) => Object.fromEntries(units.flatMap((u) => u.lessons.map((l) => [l.id, 2])));

describe("GAM-09 quiz show", () => {
  test("opens once three units are finished", () => {
    expect(unitDone(animals, finished(animals))).toBe(true);
    expect(unitDone(animals, { [animals.lessons[0].id]: 3 })).toBe(false);
    expect(canQuiz(all, finished(animals, colours))).toBe(false);
    expect(canQuiz(all, finished(animals, colours, counting))).toBe(true);
    expect(quizUnits(all, finished(animals, colours, counting)).map((u) => u.id)).toEqual([animals.id, colours.id, counting.id]);
  });

  test("ten mixed questions, drawn only from finished units, each with one right answer", () => {
    const units = [animals, colours, counting];
    for (let seed = 1; seed <= 10; seed++) {
      const q = quizGame(units, "explorer", rng(seed));
      expect(q).toHaveLength(QUIZ_LENGTH);
      expect(new Set(q.map((s) => s.unitId)).size).toBe(3); // mixed
      for (const s of q) {
        expect(units.map((u) => u.id)).toContain(s.unitId);
        expect(["listen-tap", "name-it", "clue-tap"]).toContain(s.type);
        expect(s.target).toBeTruthy();
        expect(s.options.filter((o) => o.id === s.target.id)).toHaveLength(1);
      }
      expect(new Set(q.map((s) => s.target.id)).size).toBe(QUIZ_LENGTH); // no item twice (enough items)
    }
  });

  test("the personal best is the highest quiz score", () => {
    expect(bestQuiz([])).toBeNull();
    expect(bestQuiz([{ game: "memory" }, { game: "quiz", score: 6 }, { game: "quiz", score: 9 }, { game: "quiz", score: 7 }])).toBe(9);
  });
});
