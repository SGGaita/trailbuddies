import { canMaze, canStep, exitAt, extendPath, makeMaze, mazeGame, mazeSize, solveMaze } from "./index.js";
import { rng } from "./random.js";
import animals from "../../content/src/units/animals/where-animals-live.json" with { type: "json" };

describe("GAM-07 maze to the answer", () => {
  test("every cell is reachable and there's exactly one route (a perfect maze)", () => {
    for (let s = 1; s <= 20; s++) {
      const n = 5 + (s % 3);
      const m = makeMaze(n, rng(s));
      expect(m.open).toHaveLength(n * n - 1); // a spanning tree
      for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) expect(solveMaze(m, m.start, [x, y]).length).toBeGreaterThan(0);
    }
  });

  test("a start at the bottom and three gates along the top: left, middle, right", () => {
    for (let s = 1; s <= 60; s++) {
      const n = 5 + (s % 3);
      const m = makeMaze(n, rng(s));
      expect(m.start).toEqual([Math.floor(n / 2), n - 1]);
      expect(m.exits.map((e) => e.side)).toEqual(["left", "middle", "right"]);
      for (const e of m.exits) expect(e.cell[1]).toBe(0);
      const [l, mid, r] = m.exits.map((e) => e.cell[0]);
      expect(mid - l).toBeGreaterThanOrEqual(2); // bubbles never touch
      expect(r - mid).toBeGreaterThanOrEqual(2);
      expect(l).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(n);
    }
  });

  test("no exit is on the way to another (heading for one never picks one on the way)", () => {
    for (let s = 1; s <= 200; s++) {
      const m = makeMaze(5 + (s % 3), rng(s));
      m.exits.forEach((e, i) => {
        const route = solveMaze(m, m.start, e.cell);
        for (const c of route.slice(0, -1)) expect(exitAt(m, c)).toBe(-1);
        expect(exitAt(m, route[route.length - 1])).toBe(i);
      });
    }
  });

  test("tracing: steps forward through openings, back to undo, never through walls", () => {
    const m = makeMaze(5, rng(3));
    const route = solveMaze(m, m.start, m.exits[0].cell);
    let path = [m.start];
    for (const c of route.slice(1)) path = extendPath(m, path, c);
    expect(path).toEqual(route);
    expect(exitAt(m, path[path.length - 1])).toBe(0);
    // Back one step: undo.
    expect(extendPath(m, path, path[path.length - 2])).toHaveLength(path.length - 1);
    // Touch an earlier cell: back to it.
    expect(extendPath(m, path, path[1])).toEqual(path.slice(0, 2));
    // A wall or a jump: no change.
    const last = path[path.length - 1];
    const blocked = [
      [last[0] + 1, last[1]],
      [last[0] - 1, last[1]],
      [last[0], last[1] + 1],
      [last[0], last[1] - 1],
    ].find((c) => !canStep(m, last, c));
    if (blocked) expect(extendPath(m, path, blocked)).toBe(path);
    expect(extendPath(m, [m.start], [0, 0])).toEqual([m.start]);
  });

  test("questions: one answer per exit, the target among them, a fresh maze each", () => {
    expect(canMaze(animals)).toBe(true);
    expect(canMaze({ items: [{ id: "a", label: "a" }, { id: "b", label: "b" }] })).toBe(false);
    const game = mazeGame(animals, "sprout", rng(7));
    expect(game).toHaveLength(4);
    for (const q of game) {
      expect(q.answers).toHaveLength(3);
      expect(q.answers[q.answer].id).toBe(q.target.id);
      expect(new Set(q.answers.map((a) => a.id)).size).toBe(3);
      expect(q.maze.n).toBe(mazeSize("sprout"));
    }
    expect(new Set(game.map((q) => q.target.id)).size).toBe(4);
  });
});
