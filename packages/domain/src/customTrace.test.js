import { TRACE_LIBRARY, buildCustomLesson, checkStroke, cleanTrace, normaliseLesson, normaliseStrokes, textGlyph, traceTolerance } from "./index.js";
import { rng } from "./random.js";

const wobble = (s, k = 1.5) => s.map(([x, y], i) => [x + (i % 2 ? k : -k), y + (i % 3 ? k : 0)]);

describe("BLD-17 grown-ups' own tracing", () => {
  test("a drawing is fitted to the box, keeps each stroke's start and direction, and traces like a letter", () => {
    // A kite drawn small in the corner of the pad, with a slip at the end.
    const raw = [
      [[30, 10], [40, 22], [30, 40], [20, 22], [30, 10]],
      [[30, 40], [32, 50], [28, 58]],
      [[70, 70], [70.5, 70.4]],
    ];
    const { strokes } = normaliseStrokes(raw);
    expect(strokes).toHaveLength(2); // the slip is gone
    for (const s of strokes) for (const [x, y] of s) expect(x >= 9.9 && x <= 90.1 && y >= 9.9 && y <= 90.1).toBe(true);
    expect(strokes[0][0][1]).toBeLessThan(strokes[0][3][1]); // starts at the top, goes down the right
    const tol = traceTolerance("sprout");
    for (const s of strokes) {
      expect(checkStroke(s, s, tol).ok).toBe(true);
      expect(checkStroke(wobble(s), s, tol).ok).toBe(true);
      expect(checkStroke([...s].reverse(), s, tol).ok).toBe(false);
    }
  });

  test("too small, too many or nothing at all is refused", () => {
    expect(normaliseStrokes([[[10, 10], [15, 15]]])).toEqual({ error: "small" });
    expect(normaliseStrokes([])).toEqual({ error: "empty" });
    const nine = Array.from({ length: 9 }, (_, i) => [[i * 10, 0], [i * 10, 50]]);
    expect(normaliseStrokes(nine)).toEqual({ error: "many" });
  });

  test("a name is its letters, in order, from the app's paths", () => {
    const a = textGlyph("Amani");
    expect(a.length).toBe(3 + 2 + 2 + 2 + 3); // A m a n i (i has its dot)
    const firstX = (s) => s[0][0];
    expect(firstX(a[0])).toBeLessThan(firstX(a.at(-1)));
    expect(textGlyph("!!!")).toBeNull();
  });

  test("cards keep a library shape, a name or clean points, and nothing else", () => {
    expect(cleanTrace({ shape: "heart" })).toEqual({ shape: "heart" });
    expect(cleanTrace({ shape: "dragon" })).toBeNull();
    expect(cleanTrace({ text: "  Amani!! " })).toEqual({ text: "Amani" });
    expect(cleanTrace({ strokes: [[[10, 10], [500, 10], [20.04, 30]]], image: "x" })).toEqual({ strokes: [[[10, 10], [20, 30]]] });
    expect(Object.keys(TRACE_LIBRARY)).toEqual(expect.arrayContaining(["star", "heart", "kite", "house", "fish", "moon", "sun", "flower"]));
  });

  test("a custom lesson traces the grown-up's heart, name and drawing", () => {
    const lesson = normaliseLesson({
      id: "L1",
      title: "Our things",
      template: "learn",
      cards: [
        { id: "c1", label: "heart", emoji: "❤️", trace: { shape: "heart" } },
        { id: "c2", label: "Amani", emoji: "👧🏾", trace: { text: "Amani" } },
        { id: "c3", label: "kite", emoji: "🪁", trace: normaliseStrokes([[[50, 10], [80, 50], [50, 90], [20, 50], [50, 10]]]) },
      ],
    });
    const played = buildCustomLesson(lesson, { level: 2, band: "sprout", r: rng(3) });
    const traces = played.steps.filter((s) => s.type === "trace");
    expect([...new Set(traces.map((s) => s.target.id))].sort()).toEqual(["c1", "c2", "c3"]); // each once
    expect(traces.find((s) => s.target.id === "c1").extra.strokes).toEqual(TRACE_LIBRARY.heart);
    // The name: A, m, a, n, i, one full-size letter at a time, read out at the end.
    const name = traces.filter((s) => s.target.id === "c2");
    expect(name.map((s) => s.extra.glyph)).toEqual(["A", "m", "a", "n", "i"]);
    expect(name.map((s) => !!s.explain)).toEqual([false, false, false, false, true]);
    expect(name.at(-1).explain).toEqual({ event: "lesson.word-done", vars: { word: "Amani" } });
    for (const s of traces) expect(s.extra.tolerance).toBe(traceTolerance("sprout"));
  });
});
