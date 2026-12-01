import { buildExercise, buildLesson } from "./index.js";
import { rng } from "./random.js";

const it = (id, label, opposite) => ({ id, label, emoji: "⭐", opposite });
const items = [
  it("big", "big", "small"), it("small", "small", "big"),
  it("long", "long", "short-w"), it("short-w", "short", "long"),
  it("tall", "tall", "short"), it("short", "short", "tall"),
  it("hot", "hot", "cold"), it("cold", "cold", "hot"),
];
const ctx = (next, pool = items) => ({ id: "s", next: () => next, pool, all: items, level: 3, band: "sprout", r: rng(5) });

describe("CNT-10 opposites", () => {
  test("tap the opposite: hot asks for cold, and the buddy explains", () => {
    const step = buildExercise({ type: "opposite-tap" }, ctx(items[6]));
    expect(step).toMatchObject({ type: "opposite-tap", prompt: "What is the opposite of hot?", target: { id: "cold" } });
    expect(step.options.map((o) => o.id)).toContain("cold");
    expect(step.options.map((o) => o.id)).not.toContain("hot");
    expect(step.explain).toEqual({ event: "lesson.explain-opposites", vars: { a: "hot", b: "cold" } });
    expect(step.itemIds).toEqual(["hot", "cold"]);
  });

  test("never two right answers (long/short and tall/short)", () => {
    for (let seed = 1; seed < 30; seed++) {
      const step = buildExercise({ type: "opposite-tap", choices: 4 }, { ...ctx(items[2]), r: rng(seed) });
      expect(step.options.filter((o) => o.label === "short")).toHaveLength(1);
      // "The opposite of short?" offers tall, but never long (the other short's opposite).
      const short = buildExercise({ type: "opposite-tap", choices: 4 }, { ...ctx(items[5]), r: rng(seed) });
      expect(short.target.id).toBe("tall");
      expect(short.options.map((o) => o.id)).not.toContain("long");
    }
  });

  test("a match uses the lesson's pairs when it has two that fit", () => {
    const pool = items.slice(0, 6); // big/small, long/short, tall/short: two fit (one "short")
    for (let seed = 1; seed < 20; seed++) {
      const step = buildExercise({ type: "opposite-match" }, { ...ctx(items[0], pool), r: rng(seed) });
      expect(step.items.every((i) => pool.includes(i))).toBe(true);
    }
  });

  test("match each picture to its opposite: no word twice in a column, the right side matches by partner", () => {
    for (let seed = 1; seed < 30; seed++) {
      const step = buildExercise({ type: "opposite-match" }, { ...ctx(items[0]), r: rng(seed) });
      expect(step.type).toBe("opposite-match");
      expect(step.extra.mode).toBe("opposites");
      const labels = (list) => list.map((i) => i.label);
      expect(new Set(labels(step.items)).size).toBe(step.items.length);
      expect(new Set(labels(step.options)).size).toBe(step.options.length);
      for (const o of step.options) expect(items.find((i) => i.id === o.id).opposite).toBe(o.pairOf);
      const ids = new Set(step.items.map((i) => i.id));
      for (const i of step.items) expect(ids.has(i.opposite)).toBe(false); // a pair never split
    }
  });

  test("units without opposites fall back to listen-tap and match", () => {
    const plain = [{ id: "a", label: "a" }, { id: "b", label: "b" }, { id: "c", label: "c" }];
    const c = { id: "s", next: () => plain[0], pool: plain, all: plain, level: 2, band: "sprout", r: rng(1) };
    expect(buildExercise({ type: "opposite-tap" }, c).type).toBe("listen-tap");
    expect(buildExercise({ type: "opposite-match" }, c).type).toBe("match");
  });

  test("a lesson builds every opposite step", () => {
    const unit = {
      id: "u", subject: "opposites", title: "U", band: "sprout", items,
      lessons: [{ id: "u-1", title: "1", focus: items.map((i) => i.id), exercises: [{ type: "opposite-tap" }, { type: "opposite-match" }, { type: "opposite-tap" }] }],
    };
    const lesson = buildLesson(unit, 0, { level: 2, band: "sprout", r: rng(3) });
    expect(lesson.steps.slice(1).map((s) => s.type)).toEqual(["opposite-tap", "opposite-match", "opposite-tap"]);
  });
});
