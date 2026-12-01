/**
 * LES-12 Trace: letters, numbers and shapes a child traces with a finger. Each glyph is a list
 * of strokes in a 100 x 100 box, in the order children are taught to write them; each stroke
 * runs from its start dot to its end, so direction matters too.
 *
 * Pure: shapes, the checker and choosing what to trace. The web draws the outline, the start
 * dot and arrow, and sends each finished stroke here.
 */

/** @typedef {[number, number]} Pt */
/** @typedef {Pt[]} Stroke */

const r1 = (n) => Math.round(n * 10) / 10;

/** A straight line, sampled every ~3 units. */
function line(x1, y1, x2, y2) {
  const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 3));
  return Array.from({ length: n + 1 }, (_, i) => /** @type {Pt} */ ([r1(x1 + ((x2 - x1) * i) / n), r1(y1 + ((y2 - y1) * i) / n)]));
}

/**
 * An arc of an ellipse, from angle a to b in degrees (0 = 3 o'clock; y points down, so a
 * growing angle turns clockwise on screen).
 */
function arc(cx, cy, rx, ry, a, b) {
  const n = Math.max(4, Math.ceil(Math.abs(b - a) / 10));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return /** @type {Pt} */ ([r1(cx + rx * Math.cos(t)), r1(cy + ry * Math.sin(t))]);
  });
}

/** Join pieces into one stroke (the next piece starts where the last ended). */
const join = (...parts) => parts.reduce((all, p) => (all.length ? [...all, ...p.slice(1)] : p), /** @type {Stroke} */ ([]));
/** A closed outline through the corners, back to the first (drawn clockwise from the top). */
const polygon = (pts) => join(...pts.map(([x, y], i) => line(x, y, ...pts[(i + 1) % pts.length])));
/** Corners of a regular shape, the first at the top. */
const regular = (n, cx, cy, rad) =>
  Array.from({ length: n }, (_, i) => {
    const t = ((-90 + (360 * i) / n) * Math.PI) / 180;
    return [r1(cx + rad * Math.cos(t)), r1(cy + rad * Math.sin(t))];
  });
const dot = (x, y) => [/** @type {Pt} */ ([x, y]), /** @type {Pt} */ ([x, y + 2])];

/** @type {Record<string, Stroke[]>} */
export const GLYPHS = {
  // Capital letters
  A: [line(50, 10, 22, 90), line(50, 10, 78, 90), line(33, 62, 67, 62)],
  B: [line(28, 10, 28, 90), join(line(28, 10, 54, 10), arc(54, 30, 18, 20, -90, 90), line(54, 50, 28, 50)), join(line(28, 50, 58, 50), arc(58, 70, 20, 20, -90, 90), line(58, 90, 28, 90))],
  C: [arc(54, 50, 30, 40, -45, -315)],
  D: [line(28, 10, 28, 90), join(line(28, 10, 44, 10), arc(44, 50, 30, 40, -90, 90), line(44, 90, 28, 90))],
  E: [line(30, 10, 30, 90), line(30, 10, 72, 10), line(30, 50, 64, 50), line(30, 90, 72, 90)],
  F: [line(30, 10, 30, 90), line(30, 10, 72, 10), line(30, 50, 64, 50)],
  G: [join(arc(52, 50, 30, 40, -40, -360), line(82, 50, 60, 50))],
  H: [line(28, 10, 28, 90), line(72, 10, 72, 90), line(28, 50, 72, 50)],
  I: [line(50, 10, 50, 90)],
  J: [join(line(64, 10, 64, 70), arc(46, 70, 18, 20, 0, 170))],
  K: [line(30, 10, 30, 90), line(72, 10, 30, 56), line(42, 44, 74, 90)],
  L: [join(line(30, 10, 30, 90), line(30, 90, 72, 90))],
  M: [join(line(20, 90, 20, 10), line(20, 10, 50, 60), line(50, 60, 80, 10), line(80, 10, 80, 90))],
  N: [join(line(26, 90, 26, 10), line(26, 10, 74, 90), line(74, 90, 74, 10))],
  O: [arc(50, 50, 30, 40, -90, -450)],
  P: [line(30, 10, 30, 90), join(line(30, 10, 54, 10), arc(54, 30, 20, 20, -90, 90), line(54, 50, 30, 50))],
  Q: [arc(50, 50, 30, 40, -90, -450), line(58, 70, 80, 92)],
  R: [line(30, 10, 30, 90), join(line(30, 10, 54, 10), arc(54, 30, 20, 20, -90, 90), line(54, 50, 30, 50)), line(48, 50, 74, 90)],
  S: [join(arc(50, 30, 22, 20, -20, -270), arc(50, 70, 22, 20, -90, 160))],
  T: [line(22, 10, 78, 10), line(50, 10, 50, 90)],
  U: [join(line(26, 10, 26, 62), arc(50, 62, 24, 28, 180, 0), line(74, 62, 74, 10))],
  V: [join(line(22, 10, 50, 90), line(50, 90, 78, 10))],
  W: [join(line(14, 10, 32, 90), line(32, 90, 50, 40), line(50, 40, 68, 90), line(68, 90, 86, 10))],
  X: [line(24, 10, 76, 90), line(76, 10, 24, 90)],
  Y: [line(24, 10, 50, 50), join(line(76, 10, 50, 50), line(50, 50, 50, 90))],
  Z: [join(line(24, 10, 76, 10), line(76, 10, 24, 90), line(24, 90, 76, 90))],
  // Small letters (x-height 44–90; ascenders from 10, descenders to 98)
  a: [arc(48, 67, 20, 23, -30, -390), line(68, 44, 68, 90)],
  b: [line(30, 10, 30, 90), arc(50, 67, 20, 23, 180, 540)],
  c: [arc(52, 67, 20, 23, -40, -320)],
  d: [arc(50, 67, 20, 23, -30, -390), line(70, 10, 70, 90)],
  e: [join(line(30, 67, 70, 67), arc(50, 67, 20, 23, 0, -310))],
  f: [join(arc(60, 24, 12, 14, -30, -180), line(48, 24, 48, 90)), line(36, 46, 62, 46)],
  g: [arc(50, 62, 20, 20, -30, -390), join(line(70, 44, 70, 86), arc(52, 86, 18, 12, 0, 160))],
  h: [line(30, 10, 30, 90), join(arc(50, 64, 20, 20, 180, 360), line(70, 64, 70, 90))],
  i: [line(50, 46, 50, 90), dot(50, 26)],
  j: [join(line(56, 46, 56, 86), arc(44, 86, 12, 10, 0, 170)), dot(56, 26)],
  k: [line(30, 10, 30, 90), line(66, 44, 30, 70), line(42, 62, 68, 90)],
  l: [line(50, 10, 50, 90)],
  m: [line(22, 44, 22, 90), join(arc(34, 58, 12, 14, 180, 360), line(46, 58, 46, 90)), join(arc(58, 58, 12, 14, 180, 360), line(70, 58, 70, 90))],
  n: [line(30, 44, 30, 90), join(arc(50, 64, 20, 20, 180, 360), line(70, 64, 70, 90))],
  o: [arc(50, 67, 20, 23, -90, -450)],
  p: [line(30, 44, 30, 98), arc(50, 64, 20, 22, 180, 540)],
  q: [arc(50, 64, 20, 22, -30, -390), line(70, 44, 70, 98)],
  r: [line(34, 44, 34, 90), arc(52, 62, 18, 16, 180, 300)],
  s: [join(arc(50, 55, 15, 11, -20, -270), arc(50, 77, 16, 12, -90, 160))],
  t: [join(line(48, 18, 48, 82), arc(58, 82, 10, 8, 180, 90)), line(34, 44, 64, 44)],
  u: [join(line(30, 44, 30, 68), arc(50, 68, 20, 22, 180, 0)), line(70, 44, 70, 90)],
  v: [join(line(28, 44, 50, 90), line(50, 90, 72, 44))],
  w: [join(line(18, 44, 32, 90), line(32, 90, 50, 56), line(50, 56, 68, 90), line(68, 90, 82, 44))],
  x: [line(30, 44, 70, 90), line(70, 44, 30, 90)],
  y: [line(28, 44, 50, 80), line(72, 44, 40, 98)],
  z: [join(line(28, 44, 72, 44), line(72, 44, 28, 90), line(28, 90, 72, 90))],
  // Numbers
  0: [arc(50, 50, 26, 40, -90, -450)],
  1: [join(line(36, 24, 52, 10), line(52, 10, 52, 90))],
  2: [join(arc(50, 32, 22, 22, -160, 30), line(69, 43, 26, 90), line(26, 90, 76, 90))],
  3: [join(arc(48, 30, 22, 20, -150, 90), arc(48, 70, 24, 20, -90, 150))],
  4: [join(line(60, 10, 24, 64), line(24, 64, 80, 64)), line(62, 36, 62, 90)],
  5: [join(line(70, 10, 32, 10), line(32, 10, 31, 47), arc(50, 64, 24, 24, -140, 150))],
  6: [join(arc(56, 52, 26, 40, -70, -180), arc(50, 68, 23, 22, 180, 540))],
  7: [join(line(24, 10, 76, 10), line(76, 10, 40, 90))],
  8: [join(arc(50, 30, 20, 20, -90, -270), arc(50, 70, 24, 20, -90, 270), arc(50, 30, 20, 20, 90, -90))],
  9: [join(arc(52, 32, 22, 22, 0, -360), line(74, 32, 70, 90))],
  // Shapes
  circle: [arc(50, 50, 36, 36, -90, -450)],
  square: [join(line(20, 20, 80, 20), line(80, 20, 80, 80), line(80, 80, 20, 80), line(20, 80, 20, 20))],
  triangle: [join(line(50, 14, 84, 84), line(84, 84, 16, 84), line(16, 84, 50, 14))],
  rectangle: [join(line(12, 28, 88, 28), line(88, 28, 88, 72), line(88, 72, 12, 72), line(12, 72, 12, 28))],
  // LES-20: ten, and more shapes
  10: [join(line(18, 24, 32, 10), line(32, 10, 32, 90)), arc(66, 50, 20, 40, -90, -450)],
  oval: [arc(50, 50, 40, 26, -90, -450)],
  star: [polygon([[50, 10], [27, 84], [88, 37], [12, 37], [73, 84]])],
  heart: [join(arc(32, 34, 18, 18, 0, -200), line(15.1, 40.2, 50, 88), line(50, 88, 84.9, 40.2), arc(68, 34, 18, 18, 20, -180))],
  diamond: [polygon([[50, 10], [80, 50], [50, 90], [20, 50]])],
  pentagon: [polygon(regular(5, 50, 54, 40))],
  hexagon: [polygon(regular(6, 50, 50, 40))],
};

/**
 * What a child would trace for an item: its letter (in the case it's shown), its number (0-10),
 * or its shape. Null when there's nothing to trace.
 * @param {{ label?: string, letter?: string, number?: number, tags?: string[] }} item
 */
export function glyphFor(item) {
  if (!item) return null;
  if (typeof item.number === "number") return item.number >= 0 && item.number <= 10 ? String(item.number) : null;
  if (typeof item.letter === "string" && !(item.tags || []).includes("word")) {
    const ch = item.label && item.label.length === 1 ? item.label : item.letter;
    return GLYPHS[ch] ? ch : null;
  }
  const name = String(item.label || "").toLowerCase();
  return GLYPHS[name] && name.length > 1 ? name : null;
}

/** How far from the path a finger may stray, by age band (in the 100-unit box). */
export const traceTolerance = (band) => ({ seedling: 15, sprout: 13 })[band] ?? 11;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Distance from point p to segment ab. */
function segDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
const toPath = (p, path) => (path.length < 2 ? dist(p, path[0]) : Math.min(...path.slice(1).map((b, i) => segDist(p, path[i], b))));
const lengthOf = (path) => path.slice(1).reduce((n, b, i) => n + dist(path[i], b), 0);

/**
 * Check one finished stroke against the stroke it should be. It must start near the start
 * dot, end near the end (so it goes the right way), stay close to the path, and cover most of
 * it. A dot just needs a tap near it.
 * @param {Pt[]} drawn the child's stroke, in the 100-unit box
 * @param {Stroke} want
 * @param {number} tol
 * @returns {{ ok: boolean, why?: "start" | "end" | "off" | "short" }}
 */
export function checkStroke(drawn, want, tol) {
  if (!drawn.length) return { ok: false, why: "short" };
  if (lengthOf(want) < 6) return drawn.every((p) => dist(p, want[0]) <= tol * 1.4) ? { ok: true } : { ok: false, why: "off" };
  const closed = dist(want[0], want[want.length - 1]) < 4;
  if (dist(drawn[0], want[0]) > tol * 1.4) return { ok: false, why: "start" };
  if (!closed && dist(drawn[drawn.length - 1], want[want.length - 1]) > tol * 1.6) return { ok: false, why: "end" };
  const near = drawn.filter((p) => toPath(p, want) <= tol * 1.3).length / drawn.length;
  if (near < 0.85) return { ok: false, why: "off" };
  const covered = want.filter((q) => toPath(q, drawn) <= tol).length / want.length;
  if (covered < 0.75) return { ok: false, why: "short" };
  // A closed shape (O, circle) has the same start and end: make sure it went all the way round
  // in the right direction by checking the drawn stroke passes the quarter points in order.
  if (closed) {
    // Each mark is looked for after the previous one (an 8 crosses its own middle).
    let from = 0;
    for (const f of [0.25, 0.5, 0.75]) {
      const m = want[Math.floor((want.length - 1) * f)];
      const i = drawn.findIndex((p, k) => k >= from && dist(p, m) <= tol * 1.3);
      if (i < 0) return { ok: false, why: "off" };
      from = i + 1;
    }
  }
  return { ok: true };
}
