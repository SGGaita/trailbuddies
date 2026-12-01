import { askFor, buildExercise, missLine, planHunt, tapHotspot } from "./index.js";
import { rng } from "./random.js";

const pos = (id, label, fact) => ({ id, label, fact, clue: "Where is the ball?", tags: ["position"] });
const items = [pos("in", "in", "The ball is in the box."), pos("on", "on", "The ball is on the box."), pos("under", "under", "The ball is under the table.")];
const scene = {
  id: "room",
  image: "img-room",
  alt: "A room",
  hotspots: [
    { id: "cat-under", item: "under", label: "cat under the table", shape: "rect", points: [[10, 60], [20, 70]], position: { thing: "cat", word: "under", of: "table" } },
    { id: "cat-on", item: "on", label: "cat on the chair", shape: "rect", points: [[30, 40], [40, 50]], position: { thing: "cat", word: "on", of: "chair" } },
    { id: "ball-in", item: "in", label: "ball in the box", shape: "rect", points: [[50, 40], [60, 50]], position: { thing: "ball", word: "in", of: "box" } },
    { id: "bench", label: "bench", shape: "rect", points: [[70, 80], [90, 90]] },
  ],
};

describe("CNT-11 where is it?", () => {
  test("'Where is the ball?' with position words; the buddy says where it is", () => {
    const step = buildExercise({ type: "where-is-it", choices: 3 }, { id: "s", next: () => items[0], pool: items, all: items, level: 2, band: "sprout", r: rng(2) });
    expect(step).toMatchObject({ type: "where-is-it", prompt: "Where is the ball?", target: { id: "in" } });
    expect(step.options.map((o) => o.id).sort()).toEqual(["in", "on", "under"]);
    expect(step.explain).toEqual({ event: "lesson.explain-where", vars: { fact: "The ball is in the box." } });
  });

  test("a scene asks for the cat under the table; the cat on the chair gets a gentle miss", () => {
    const hunt = planHunt([scene], items, { level: 2, r: rng(1) });
    const k = hunt.targets.indexOf("under");
    expect(hunt.spots[k]).toBe("cat-under");
    expect(askFor(scene, "cat-under", "under")).toBe("Tap the cat under the table!");
    const found = hunt.targets.slice(0, k);
    expect(tapHotspot(hunt, found, "cat-on").correct).toBe(false);
    expect(missLine(hunt, k, "cat-on", "under")).toBe("That cat is on the chair. Find the one under the table.");
    expect(missLine(hunt, k, "bench", "under")).toBe("That's a bench. Can you find the cat under the table?");
    expect(tapHotspot(hunt, found, "cat-under").correct).toBe(true);
  });

  test("units without position pictures fall back", () => {
    const plain = [{ id: "a", label: "a" }, { id: "b", label: "b" }];
    expect(buildExercise({ type: "where-is-it" }, { id: "s", next: () => plain[0], pool: plain, all: plain, level: 2, band: "sprout", r: rng(1) }).type).toBe("listen-tap");
  });
});
