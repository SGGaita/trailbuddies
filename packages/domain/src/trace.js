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

/* ---------- BLD-17: grown-ups' own tracing ---------- */

/**
 * Ready-made shapes a grown-up can pick for a card. The glyph shapes plus a few things children
 * love to draw; each is in the 100-unit box and drawn the way a child would.
 * @type {Record<string, Stroke[]>}
 */
export const TRACE_LIBRARY = {
  star: GLYPHS.star,
  heart: GLYPHS.heart,
  kite: [polygon([[50, 8], [78, 40], [50, 92], [22, 40]])],
  house: [polygon([[50, 10], [86, 44], [86, 90], [14, 90], [14, 44]])],
  fish: [join(arc(42, 50, 30, 22, 180, 360), line(72, 50, 90, 32), line(90, 32, 90, 68), line(90, 68, 72, 50), arc(42, 50, 30, 22, 0, 180))],
  moon: [join(arc(50, 50, 38, 38, -90, 90), arc(40, 50, 24, 38, 90, -90))],
  sun: [arc(50, 50, 20, 20, -90, 270), line(50, 22, 50, 8), line(78, 50, 92, 50), line(50, 78, 50, 92), line(22, 50, 8, 50)],
  flower: [
    arc(50, 24, 12, 12, 90, 450),
    arc(72, 44, 12, 12, 180, 540),
    arc(50, 64, 12, 12, -90, 270),
    arc(28, 44, 12, 12, 0, 360),
    line(50, 76, 50, 96),
  ],
  circle: GLYPHS.circle,
  square: GLYPHS.square,
  triangle: GLYPHS.triangle,
  diamond: GLYPHS.diamond,
};

const lengthOfStroke = (s) => s.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);

/** Ramer-Douglas-Peucker: drop points that sit on a nearly straight run. */
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let worst = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    // A closed stroke starts and ends at the same point: measure from that point instead.
    const d = len < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
    if (d > worst) [worst, at] = [d, i];
  }
  if (worst <= eps) return [a, b];
  return [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
}

/** Points every `step` units along a stroke, so a drawn path checks like a built-in one. */
function resample(pts, step = 3) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1];
    const [x2, y2] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step));
    for (let k = 1; k <= n; k++) out.push([r1(x1 + ((x2 - x1) * k) / n), r1(y1 + ((y2 - y1) * k) / n)]);
  }
  return out;
}

export const DRAW_LIMITS = { strokes: 8, points: 400, minSize: 20, margin: 10 };

/**
 * A grown-up's drawing made ready to trace (BLD-17). Strokes come in the pad's 100-unit box;
 * slips (strokes shorter than 3 units) are dropped, wobbles are smoothed, the drawing is fitted
 * to the box with a margin, and each stroke keeps its start and direction.
 * @param {number[][][]} raw strokes of [x, y] points
 * @returns {{ strokes: Stroke[] } | { error: "empty" | "small" | "many" }}
 */
export function normaliseStrokes(raw) {
  const strokes = (Array.isArray(raw) ? raw : [])
    .map((s) => (Array.isArray(s) ? s : []).filter((p) => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite)).map(([x, y]) => [x, y]))
    .filter((s) => s.length >= 2 && lengthOfStroke(s) >= 3);
  if (!strokes.length) return { error: "empty" };
  if (strokes.length > DRAW_LIMITS.strokes) return { error: "many" };
  const all = strokes.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.max(x1 - x0, y1 - y0);
  if (size < DRAW_LIMITS.minSize) return { error: "small" };
  const k = (100 - 2 * DRAW_LIMITS.margin) / size;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const fit = ([x, y]) => [50 + (x - cx) * k, 50 + (y - cy) * k];
  return {
    strokes: strokes.map((s) => resample(simplify(s.map(fit), 1.2)).slice(0, DRAW_LIMITS.points)),
  };
}

/**
 * A word laid out for tracing (BLD-17): its letters side by side in the box, from the app's
 * letter paths, one after another. Letters the app can't trace are skipped.
 * @param {string} text
 * @returns {Stroke[] | null}
 */
export function textGlyph(text) {
  const letters = [...String(text || "")].filter((ch) => GLYPHS[ch] || GLYPHS[ch.toUpperCase()]).slice(0, 10);
  if (!letters.length) return null;
  const n = letters.length;
  const scale = Math.min(1, 1.6 / n);
  const cell = 100 / n;
  return letters.flatMap((ch, i) =>
    (GLYPHS[ch] || GLYPHS[ch.toUpperCase()]).map((s) => s.map(([x, y]) => [r1(cell * i + cell / 2 + (x - 50) * scale), r1(50 + (y - 50) * scale)])),
  );
}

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
