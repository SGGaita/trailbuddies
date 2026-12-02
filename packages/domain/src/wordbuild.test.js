import { buildExercise, buildLesson } from "./index.js";
import { rng } from "./random.js";

const w = (id, label, extra = {}) => ({ id, label, emoji: "⭐", tags: ["word"], ...extra });
const items = [
  w("cat", "cat", { family: "at" }),
  w("hat", "hat", { family: "at", build: { from: "cat" } }),
  w("mat", "mat", { family: "at", build: { from: "hat" } }),
  w("dog", "dog"),
  w("dogs", "dogs", { build: { from: "dog", add: "s" } }),
  w("sun", "sun"),
  w("flower", "flower"),
  w("sunflower", "sunflower", { build: { join: ["sun", "flower"] } }),
];
const ctx = (t) => ({ id: "s", next: () => t, pool: items, all: items, level: 2, band: "explorer", r: rng(4) });

describe("CNT-12 word building", () => {
  test("change one letter: cat to hat, the rest already in place; the family is read together", () => {
    const step = buildExercise({ type: "build-word" }, ctx(items[1]));
    expect(step.extra.mode).toBe("change");
    expect(step.say).toBe("This says cat. Change the c to h. What word is it now?");
    expect(step.items.map((x) => [x.letter, !!x.given])).toEqual([["h", false], ["a", true], ["t", true]]);
    expect(step.options.map((o) => o.letter)).toContain("h");
    // Spare tiles never repeat a letter of cat or hat.
    expect(step.options.filter((o) => !step.items.includes(o)).every((o) => !"cath".includes(o.letter))).toBe(true);
    expect(step.explain).toEqual({ event: "lesson.word-family", vars: { words: "cat, hat, mat" } });
  });

  test("more than one: dog plus s, one dog and three dogs", () => {
    const step = buildExercise({ type: "build-word" }, ctx(items[4]));
    expect(step.extra).toMatchObject({ mode: "plural", count: 3, from: { id: "dog" } });
    expect(step.items.filter((x) => !x.given).map((x) => x.letter)).toEqual(["s"]);
    expect(step.explain).toEqual({ event: "lesson.word-plural", vars: { one: "dog", many: "dogs", n: "three" } });
  });

  test("join two words: sun + flower = sunflower", () => {
    const step = buildExercise({ type: "build-word" }, ctx(items[7]));
    expect(step.extra.mode).toBe("join");
    expect(step.items.map((x) => x.letter)).toEqual(["sun", "flower"]);
    expect(step.options.map((o) => o.letter)).toEqual(expect.arrayContaining(["sun", "flower"]));
    expect(step.explain.vars).toEqual({ a: "sun", b: "flower", word: "sunflower" });
  });

  test("a lesson whose new words are built builds those, not the starting word", () => {
    const unit = {
      id: "u", subject: "language", title: "U", band: "explorer", items,
      lessons: [{ id: "u-1", title: "at", focus: ["cat", "hat", "mat"], exercises: [{ type: "build-word" }, { type: "build-word" }, { type: "build-word" }] }],
    };
    for (let seed = 1; seed < 10; seed++) {
      const lesson = buildLesson(unit, 0, { level: 2, band: "explorer", r: rng(seed) });
      for (const s of lesson.steps.slice(1)) expect(["hat", "mat"]).toContain(s.target.id);
    }
  });
});
