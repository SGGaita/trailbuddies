import { GLYPHS, buildExercise, buildLesson, checkStroke, glyphFor, traceTolerance } from "./index.js";
import { rng } from "./random.js";

const jitter = (stroke, by = 3) => stroke.map(([x, y], i) => [x + (i % 2 ? by : -by), y + (i % 3 ? by : -by / 2)]);

describe("LES-12 trace", () => {
  test("every letter, number and shape has strokes inside the box", () => {
    for (const ch of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", "circle", "square", "triangle", "rectangle", "10", "oval", "star", "heart", "diamond", "pentagon", "hexagon"]) {
      const g = GLYPHS[ch];
      expect(g?.length).toBeGreaterThan(0);
      for (const s of g) for (const [x, y] of s) expect(x >= 0 && x <= 100 && y >= 0 && y <= 100).toBe(true);
    }
  });

  test("tracing along the path (a wobbly finger too) completes each stroke", () => {
    const tol = traceTolerance("sprout");
    for (const ch of ["A", "B", "S", "a", "8", "5", "circle", "triangle"])
      for (const s of GLYPHS[ch]) {
        expect(checkStroke(s, s, tol).ok).toBe(true);
        expect(checkStroke(jitter(s), s, tol).ok).toBe(true);
      }
  });

  test("the wrong direction, a stroke off the path or half a stroke gets a gentle retry", () => {
    const tol = traceTolerance("sprout");
    const [down] = GLYPHS.I;
    expect(checkStroke([...down].reverse(), down, tol)).toEqual({ ok: false, why: "start" });
    expect(checkStroke(down.map(([x, y]) => [x + 30, y]), down, tol).ok).toBe(false);
    expect(checkStroke(down.slice(0, Math.floor(down.length / 3)), down, tol).ok).toBe(false);
    const [o] = GLYPHS.O; // a circle the other way round
    expect(checkStroke([o[0], ...o.slice(1).reverse()], o, tol)).toEqual({ ok: false, why: "off" });
    const [, dotI] = GLYPHS.i;
    expect(checkStroke([[51, 27]], dotI, tol).ok).toBe(true);
    expect(checkStroke([[80, 80]], dotI, tol).ok).toBe(false);
  });

  test("what to trace: the letter as shown, numbers 0–9, named shapes", () => {
    expect(glyphFor({ label: "A", letter: "a" })).toBe("A");
    expect(glyphFor({ label: "s", letter: "s" })).toBe("s");
    expect(glyphFor({ label: "3", number: 3 })).toBe("3");
    expect(glyphFor({ label: "10", number: 10 })).toBe("10");
    expect(glyphFor({ label: "11", number: 11 })).toBeNull();
    expect(glyphFor({ label: "Heart" })).toBe("heart");
    expect(glyphFor({ label: "circle" })).toBe("circle");
    expect(glyphFor({ label: "cat", letter: "c", tags: ["word"] })).toBeNull();
    expect(glyphFor({ label: "clock" })).toBeNull();
    expect(traceTolerance("seedling")).toBeGreaterThan(traceTolerance("explorer"));
  });

  test("a trace step picks something traceable, or falls back when a unit has nothing", () => {
    const items = [
      { id: "a", label: "A", letter: "a", tags: ["letter"] },
      { id: "b", label: "B", letter: "b", tags: ["letter"] },
    ];
    const ctx = { id: "s1", next: () => items[1], pool: items, all: items, level: 2, band: "sprout", r: rng(1) };
    const step = buildExercise({ type: "trace" }, ctx);
    expect(step).toMatchObject({ type: "trace", prompt: "Trace B!", itemIds: ["b"], extra: { glyph: "B", tolerance: 13 } });
    expect(step.extra.strokes).toBe(GLYPHS.B);
    expect(step.say).toContain("green dot");
    const animals = [{ id: "dog", label: "dog" }, { id: "cow", label: "cow" }];
    expect(buildExercise({ type: "trace" }, { ...ctx, next: () => animals[0], pool: animals, all: animals }).type).toBe("listen-tap");
  });
});

describe("LES-20 more to trace", () => {
  const tol = traceTolerance("sprout");

  test("ten is a 1 then a 0, side by side", () => {
    const [one, zero] = GLYPHS["10"];
    expect(Math.max(...one.map(([x]) => x))).toBeLessThan(Math.min(...zero.map(([x]) => x)));
    expect(GLYPHS["10"]).toHaveLength(2);
  });

  test("new shapes trace from the top and all the way round, the right way", () => {
    for (const name of ["oval", "star", "heart", "diamond", "pentagon", "hexagon", "10"])
      for (const s of GLYPHS[name]) {
        expect(checkStroke(s, s, tol).ok).toBe(true);
        expect(checkStroke(jitter(s), s, tol).ok).toBe(true);
      }
    for (const name of ["oval", "diamond", "hexagon"]) {
      const [s] = GLYPHS[name];
      expect(checkStroke([s[0], ...s.slice(1).reverse()], s, tol).ok).toBe(false);
    }
  });

  test("a trace lesson works through its new items in order, once each", () => {
    const letters = [..."ABCDE"].map((ch) => ({ id: ch, label: ch, letter: ch.toLowerCase(), tags: ["letter"] }));
    const unit = {
      id: "t", subject: "language", title: "T", band: "sprout", items: letters,
      lessons: [{ id: "t-1", title: "A-E", focus: letters.map((l) => l.id), exercises: letters.map(() => ({ type: "trace" })) }],
    };
    for (let seed = 1; seed <= 6; seed++) {
      const lesson = buildLesson(unit, 0, { level: 2, band: "sprout", r: rng(seed) });
      expect(lesson.steps.filter((s) => s.type === "trace").map((s) => s.extra.glyph)).toEqual([..."ABCDE"]);
    }
  });
});
