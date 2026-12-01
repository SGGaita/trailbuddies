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
 * @property {{ thing: string, word: string, of: string }} [position] CNT-11: "the cat under the table"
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
  // CNT-11: a position word is found at one place ("the cat under the table"), so its ask
  // names that spot; other targets count wherever they are.
  const spots = targets.map((id) => {
    const placed = best.scene.hotspots.filter((h) => h.item === id && h.position);
    return placed.length ? placed[Math.floor(r() * placed.length)].id : null;
  });
  return { scene: best.scene, targets, spots };
}

/** "the cat under the table". @param {Hotspot} h */
export const placeWords = (h) => `the ${h.position.thing} ${h.position.word} the ${h.position.of}`;

/**
 * What the buddy asks for a target: "Tap the cat under the table!" at a placed spot,
 * otherwise "Find a triangle!".
 * @param {Scene} scene @param {string | null} spot @param {string} name the item's word
 */
export const askFor = (scene, spot, name) => {
  const h = spot && scene.hotspots.find((x) => x.id === spot);
  return h?.position ? `Tap ${placeWords(h)}!` : `Find ${withArticle(name)}!`;
};

/**
 * What the buddy says after a miss: "That cat is on the chair. Find the one under the table."
 * for the same kind of thing somewhere else, otherwise "That's a bench. Can you find a circle?".
 * @param {{ scene: Scene, spots?: (string | null)[] }} hunt @param {number} index which target
 * @param {string} hotspotId what was tapped @param {string} name the wanted item's word
 */
export function missLine(hunt, index, hotspotId, name) {
  const h = hunt.scene.hotspots.find((x) => x.id === hotspotId);
  const spot = hunt.spots?.[index];
  const want = spot && hunt.scene.hotspots.find((x) => x.id === spot);
  if (want?.position && h?.position && h.position.thing === want.position.thing)
    return `That ${h.position.thing} is ${h.position.word} the ${h.position.of}. Find the one ${want.position.word} the ${want.position.of}.`;
  const tapped = h?.position ? placeWords(h) : withArticle(h?.label || "");
  return `That's ${tapped}. Can you find ${want?.position ? placeWords(want) : withArticle(name)}?`;
}

/**
 * Judge a tap on a hotspot. The buddy asks for one target at a time; tapping any region that
 * shows that item counts (a scene can have two circles). Anything else is a gentle miss that
 * says what was tapped.
 * @param {{ scene: Scene, targets: string[], spots?: (string | null)[] }} hunt
 * @param {string[]} found item ids found so far, in order
 * @param {string} hotspotId
 * @returns {{ correct: boolean, finished: boolean, item?: string, tapped: string }}
 */
export function tapHotspot(hunt, found, hotspotId) {
  const h = hunt.scene.hotspots.find((x) => x.id === hotspotId);
  const want = hunt.targets[found.length];
  if (!h || !want) return { correct: false, finished: !want, tapped: h?.label || "" };
  const spot = hunt.spots?.[found.length];
  if (h.item === want && (!spot || h.id === spot))
    return { correct: true, finished: found.length + 1 === hunt.targets.length, item: want, tapped: h.label };
  return { correct: false, finished: false, tapped: h.label };
}

/** Hotspots that show an item (for the hint glow). @param {Scene} scene @param {string} itemId */
export const hotspotsFor = (scene, itemId) => scene.hotspots.filter((h) => h.item === itemId).map((h) => h.id);

/** "a triangle", "an oval". @param {string} word */
export const withArticle = (word) => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;

/* ---------- Drawing scenes in /admin (LES-21 part 2) ---------- */

/** Scene pictures are cropped to this shape (width / height) so hotspots line up everywhere. */
export const SCENE_ASPECT = 16 / 10;

/**
 * The centre crop of a picture to the scene shape, and its output size (at most 1600 wide).
 * @param {number} w @param {number} h @param {number} [maxW]
 */
export function sceneCrop(w, h, maxW = 1600) {
  const sw = Math.min(w, Math.round(h * SCENE_ASPECT));
  const sh = Math.round(sw / SCENE_ASPECT);
  const ow = Math.min(sw, maxW);
  return { sx: Math.floor((w - sw) / 2), sy: Math.floor((h - sh) / 2), sw, sh, ow, oh: Math.round(ow / SCENE_ASPECT) };
}

const r1 = (n) => Math.round(Math.max(0, Math.min(100, n)) * 10) / 10;
/** @param {string} base @param {string[]} taken */
const freeId = (base, taken) => {
  const slug =
    String(base || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "spot";
  let id = slug;
  for (let n = 2; taken.includes(id); n++) id = `${slug}-${n}`;
  return id;
};

/** A new, empty scene on a picture. @param {string} image asset id @param {string[]} taken scene ids */
export const newScene = (image, taken) => ({ id: freeId("scene", taken), image, alt: "", hotspots: [] });

/**
 * A hotspot from a drag on the picture (both corners in %). A circle fills the dragged box.
 * Too small a drag (a slip) gives null.
 * @param {"rect" | "circle"} shape @param {number[]} a @param {number[]} b @param {string[]} taken hotspot ids
 * @returns {Hotspot | null}
 */
export function hotspotFromDrag(shape, a, b, taken) {
  const [x1, x2] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
  const [y1, y2] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  if (x2 - x1 < 1.5 || y2 - y1 < 1.5) return null;
  const id = freeId(shape, taken);
  if (shape === "circle") {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    return { id, label: "", shape, points: [[r1(cx), r1(cy)], [r1(x2), r1(y2)]] };
  }
  return { id, label: "", shape, points: [[r1(x1), r1(y1)], [r1(x2), r1(y2)]] };
}

/**
 * A polygon hotspot from its clicked corners (at least three). @param {number[][]} corners @param {string[]} taken
 * @returns {Hotspot | null}
 */
export const hotspotFromCorners = (corners, taken) =>
  corners.length < 3 ? null : { id: freeId("shape", taken), label: "", shape: "polygon", points: corners.slice(0, 12).map(([x, y]) => [r1(x), r1(y)]) };

/** Give a hotspot a name; its id follows the name while it's still the drawn default. @param {Hotspot} h @param {string} label @param {string[]} taken */
export function nameHotspot(h, label, taken) {
  const auto = /^(rect|circle|shape)(-\d+)?$/.test(h.id);
  return { ...h, label, id: auto && label.trim() ? freeId(label, taken.filter((x) => x !== h.id)) : h.id };
}
