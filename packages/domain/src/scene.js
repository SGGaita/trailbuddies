/**
 * LES-21 Scene hunt: find items in a busy picture. A unit can carry scenes; each hotspot is a
 * region of the picture (in % of its width and height) that points at an item, or just has a
 * name so the buddy can say what was tapped ("That's a bench").
 *
 * Pure: choosing the targets for a step and judging a tap. The web draws the scene with a
 * button over every hotspot.
 */

/**
 * @typedef {object} Hotspot
 * @property {string} id
 * @property {string} [item] the item this region shows; none = named only, never a target
 * @property {string} label what it is ("red roof", "bench")
 * @property {"rect" | "circle" | "polygon"} shape
 * @property {number[][]} points rect: [[left, top], [right, bottom]]; circle: [[cx, cy], [edgeX, edgeY]]; polygon: corners
 */
/** @typedef {{ id: string, image: string, alt: string, imageSrc?: string, hidden?: boolean, hotspots: Hotspot[] }} Scene */

/** How many things to find, by level (3–5, never more than the scene has). */
export const huntSize = (level) => (level <= 1 ? 3 : level === 2 ? 4 : 5);

/**
 * The box a hotspot covers, in % of the picture: { left, top, width, height, round }.
 * @param {Hotspot} h
 */
export function hotspotBox(h) {
  if (h.shape === "circle") {
    const [[cx, cy], [ex, ey]] = h.points;
    const rx = Math.abs(ex - cx) || Math.abs(ey - cy);
    const ry = Math.abs(ey - cy) || rx;
    return { left: cx - rx, top: cy - ry, width: rx * 2, height: ry * 2, round: true };
  }
  const xs = h.points.map((p) => p[0]);
  const ys = h.points.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top, round: false };
}

/**
 * Pick a scene and the things to find in it: items from the pool that have a hotspot,
 * the lesson's new items first, in the order the buddy will ask for them.
 * @param {Scene[]} scenes
 * @param {Array<{ id: string }>} pool items the step may use
 * @param {{ level: number, prefer?: string[], r: () => number }} opts
 * @returns {null | { scene: Scene, targets: string[] }}
 */
export function planHunt(scenes, pool, { level, prefer = [], r }) {
  const inPool = new Set(pool.map((i) => i.id));
  let best = null;
  for (const scene of scenes || []) {
    if (scene.hidden) continue; // its picture isn't approved for this build yet
    const findable = [...new Set(scene.hotspots.filter((h) => h.item && inPool.has(h.item)).map((h) => h.item))];
    if (findable.length < 2) continue;
    const score = findable.filter((id) => prefer.includes(id)).length * 10 + findable.length;
    if (!best || score > best.score) best = { scene, findable, score };
  }
  if (!best) return null;
  const first = best.findable.filter((id) => prefer.includes(id));
  const rest = best.findable.filter((id) => !prefer.includes(id));
  // Shuffle each part so repeat plays ask in a different order.
  const mix = (list) => list.map((id) => [r(), id]).sort((a, b) => a[0] - b[0]).map(([, id]) => id);
  const targets = [...mix(first), ...mix(rest)].slice(0, Math.max(2, huntSize(level)));
  return { scene: best.scene, targets };
}

/**
 * Judge a tap on a hotspot. The buddy asks for one target at a time; tapping any region that
 * shows that item counts (a scene can have two circles). Anything else is a gentle miss that
 * says what was tapped.
 * @param {{ scene: Scene, targets: string[] }} hunt
 * @param {string[]} found item ids found so far, in order
 * @param {string} hotspotId
 * @returns {{ correct: boolean, finished: boolean, item?: string, tapped: string }}
 */
export function tapHotspot(hunt, found, hotspotId) {
  const h = hunt.scene.hotspots.find((x) => x.id === hotspotId);
  const want = hunt.targets[found.length];
  if (!h || !want) return { correct: false, finished: !want, tapped: h?.label || "" };
  if (h.item === want) return { correct: true, finished: found.length + 1 === hunt.targets.length, item: want, tapped: h.label };
  return { correct: false, finished: false, tapped: h.label };
}

/** Hotspots that show an item (for the hint glow). @param {Scene} scene @param {string} itemId */
export const hotspotsFor = (scene, itemId) => scene.hotspots.filter((h) => h.item === itemId).map((h) => h.id);

/** "a triangle", "an oval". @param {string} word */
export const withArticle = (word) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
