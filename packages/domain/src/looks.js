/**
 * RWD-10 Game unlocks and trail decorations: card backs for Memory flip ("cards") and things that
 * line the trail path ("trail"), bought with treasures. One of each kind is in use at a time, or
 * none (the built-in look). The choice is kept with the treasure room (`room.cards`,
 * `room.trail`) on the learner, so it saves and syncs like the room does.
 */

/** @typedef {"cards" | "trail"} LookKind */
/** @typedef {{ id: string, kind: LookKind, price: number }} Look */

/**
 * The look in use, or null for the built-in one. A look that isn't owned (a grown-up reversed
 * the purchase) or no longer exists isn't used.
 * @param {any} room the learner's stored room
 * @param {LookKind} kind @param {string[]} owned @param {Look[]} looks
 * @returns {string | null}
 */
export function lookInUse(room, kind, owned, looks) {
  const id = room?.[kind];
  return typeof id === "string" && owned.includes(id) && looks.some((l) => l.id === id && l.kind === kind) ? id : null;
}

/**
 * The room with a look in use (`null` goes back to the built-in one). The rest of the room stays.
 * @param {any} room @param {LookKind} kind @param {string | null} id
 */
export const withLook = (room, kind, id) => ({ ...(room || {}), [kind]: id });

/** The card backs a learner can pick when Memory flip starts. @param {string[]} owned @param {Look[]} looks */
export const cardBacks = (owned, looks) => looks.filter((l) => l.kind === "cards" && owned.includes(l.id));

/** How far a decoration sits from the middle of the path, and how near it may be to a stone. */
const SIDE = 52;
const CLEAR = 68;
/** How near two decorations may be, so they never overlap. */
const APART = 56;
/** Half the space a unit's banner takes. */
const BANNER = { x: 200, y: 62 };

/**
 * Where decorations go: one on each side of the path, half way between two stones. Places that
 * would touch a stone or a banner, or an earlier decoration, or fall
 * off the edge, are left out.
 * @param {{ width: number, nodes: { kind: string, x: number, y: number }[], path: Array<[number, number]> }} trail
 *   from layoutTrail()
 * @returns {{ id: string, x: number, y: number }[]}
 */
export function decorationSpots({ width, nodes, path }) {
  const out = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x1, y1] = path[i];
    const [x2, y2] = path[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    for (const side of [-1, 1]) {
      const x = Math.round((x1 + x2) / 2 + (side * SIDE * (y2 - y1)) / len);
      const y = Math.round((y1 + y2) / 2 - (side * SIDE * (x2 - x1)) / len);
      if (x < 30 || x > width - 30) continue;
      const blocked = nodes.some((n) =>
        n.kind === "banner" ? Math.abs(n.x - x) < BANNER.x && Math.abs(n.y - y) < BANNER.y : Math.hypot(n.x - x, n.y - y) < CLEAR,
      );
      if (!blocked && out.every((s) => Math.hypot(s.x - x, s.y - y) >= APART)) out.push({ id: `${i}${side < 0 ? "a" : "b"}`, x, y });
    }
  }
  return out;
}
