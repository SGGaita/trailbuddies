/**
 * GAM-07 Maze to the answer: the buddy asks for something; three exits each show an answer.
 * The child traces a path from the start to an exit; the buddy walks it and reacts.
 * Pure rules: the maze (a "perfect" maze, every cell reachable by exactly one route), tracing,
 * exits and the questions. Cells are [x, y] with y = 0 at the top.
 */
import { shuffle } from "./random.js";

/** Maze side by band: 5 × 5 for Seedlings, 6 × 6 for Sprouts, 7 × 7 for Explorers and up. */
export const mazeSize = (band) => (band === "seedling" ? 5 : band === "sprout" ? 6 : 7);

/** Questions per game: 3, 4 or 5 by band. */
export const mazeRounds = (band) => (band === "seedling" ? 3 : band === "sprout" ? 4 : 5);

const key = ([x, y]) => `${x},${y}`;
const edge = (a, b) => [key(a), key(b)].sort().join("|");
const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

/**
 * A maze with a start (bottom middle) and three exits: one in the top row, one on the left
 * edge and one on the right edge (both in the top half), each opening to the outside.
 * @param {number} n side
 * @param {() => number} r
 */
export function makeMaze(n, r) {
  for (let tries = 0; ; tries++) {
    const maze = carve(n, r);
    // Each exit must be reachable without walking through another exit (else a child
    // heading for one answer would "choose" the one on the way).
    for (let k = 0; k < 40; k++) {
      const exits = pickExits(n, r);
      const withExits = { ...maze, exits };
      const clear = exits.every((e, i) =>
        solveMaze(withExits, maze.start, e.cell)
          .slice(0, -1)
          .every((c) => exits.every((o, j) => j === i || !same(o.cell, c))),
      );
      if (clear) return withExits;
    }
    if (tries > 50) throw new Error("no maze with three clear exits");
  }
}

/** A perfect maze (recursive backtracker) with its start at the bottom middle. */
function carve(n, r) {
  const open = new Set();
  const seen = new Set(["0,0"]);
  const stack = [[0, 0]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = shuffle(
      [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ],
      r,
    ).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(`${a},${b}`));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const c = next[0];
    open.add(edge([x, y], c));
    seen.add(key(c));
    stack.push(c);
  }
  return { n, open: [...open], start: [Math.floor(n / 2), n - 1], exits: [] };
}

/** Three exits: top row, left edge and right edge (both in the top half), all different. */
function pickExits(n, r) {
  const half = Math.max(1, Math.floor(n / 2));
  const exits = [
    { cell: [Math.floor(r() * n), 0], side: "top" },
    { cell: [0, Math.floor(r() * half)], side: "left" },
    { cell: [n - 1, Math.floor(r() * half)], side: "right" },
  ];
  if (exits[0].cell[0] === 0 && exits[1].cell[1] === 0) exits[0].cell = [1, 0];
  if (exits[0].cell[0] === n - 1 && exits[2].cell[1] === 0) exits[0].cell = [n - 2, 0];
  return exits;
}

/** Whether you can step from cell a to cell b (next to each other, no wall between). */
export function canStep(maze, a, b) {
  const d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  return d === 1 && maze.open.includes(edge(a, b));
}

/**
 * Trace one more cell: a step forward adds it, stepping back onto the last cell undoes, and
 * touching an earlier cell of the path goes back to it. Anything else leaves the path as it was.
 * @param {any} maze @param {Array<[number, number]>} path starts at the start cell
 * @param {[number, number]} cell
 */
export function extendPath(maze, path, cell) {
  const last = path[path.length - 1];
  if (same(last, cell)) return path;
  const at = path.findIndex((p) => same(p, cell));
  if (at >= 0) return path.slice(0, at + 1);
  return canStep(maze, last, cell) ? [...path, cell] : path;
}

/** Which exit a cell is (index), or -1. */
export const exitAt = (maze, cell) => maze.exits.findIndex((e) => same(e.cell, cell));

/** The route between two cells (breadth-first; a perfect maze has exactly one). */
export function solveMaze(maze, from, to) {
  const prev = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    if (same(c, to)) break;
    for (const d of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nb = [c[0] + d[0], c[1] + d[1]];
      if (!prev.has(key(nb)) && canStep(maze, c, nb)) {
        prev.set(key(nb), c);
        queue.push(nb);
      }
    }
  }
  if (!prev.has(key(to))) return [];
  const route = [];
  for (let c = to; c; c = prev.get(key(c))) route.unshift(c);
  return route;
}

/** A topic can be a maze game when it has at least three different items. */
export const canMaze = (unit) => new Set((unit?.items || []).map((i) => i.label)).size >= 3;

/**
 * The questions for one game: each asks for one item and puts it and two others at the
 * three exits (in a shuffled order), with a fresh maze.
 * @param {{ items: any[] }} unit @param {string} band @param {() => number} r
 */
export function mazeGame(unit, band, r) {
  const items = unit.items.filter((it, i, all) => all.findIndex((x) => x.label === it.label) === i);
  const targets = shuffle(items, r).slice(0, Math.min(mazeRounds(band), items.length));
  return targets.map((target, i) => {
    const others = shuffle(
      items.filter((x) => x.id !== target.id),
      r,
    ).slice(0, 2);
    const answers = shuffle([target, ...others], r);
    return { id: `q${i + 1}`, target, answers, answer: answers.indexOf(target), maze: makeMaze(mazeSize(band), r) };
  });
}
