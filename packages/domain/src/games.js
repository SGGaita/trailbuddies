/**
 * Games corner (GAM-01, GAM-03, GAM-05). Games take any set of items (built-in units now,
 * custom lessons later), so new content works in games without code changes.
 */
import { shuffle } from "./random.js";

/** Games played on any topic. Subject games (GAM-08) are listed in signature.js. */
export const GAMES = ["memory", "jigsaw", "race", "maze"];

/** Memory flip: 6 cards for Seedlings, 8 for Sprouts, 12 for Explorers and up. */
export const memoryCards = (band) => (band === "seedling" ? 6 : band === "sprout" ? 8 : 12);

/** Jigsaw: 4 pieces for Seedlings (with a faint guide), 9 for Sprouts, 16 for Explorers and up. */
export const jigsawSide = (band) => (band === "seedling" ? 2 : band === "sprout" ? 3 : 4);

/**
 * A shuffled memory deck: pairs of the same picture. Uses as many different items as
 * the band's card count allows (fewer if the set is small).
 * @param {Array<{ id: string, label: string, emoji?: string, image?: string }>} items
 * @param {string} band
 * @param {() => number} r
 */
export function memoryDeck(items, band, r) {
  const pairs = Math.min(memoryCards(band) / 2, items.length);
  const chosen = shuffle(items, r).slice(0, pairs);
  return shuffle(
    chosen.flatMap((it) => [0, 1].map((k) => ({ key: `${it.id}-${k}`, pairId: it.id, item: it }))),
    r,
  );
}

/**
 * Jigsaw pieces in a shuffled tray. Each piece knows its home cell.
 * @param {number} side 2, 3 or 4
 * @param {() => number} r
 */
export function jigsawPieces(side, r) {
  const cells = Array.from({ length: side * side }, (_, i) => ({ id: `p${i}`, row: Math.floor(i / side), col: i % side }));
  return shuffle(cells, r);
}

/**
 * Game topics (GAM-04): every unit with content. A topic opens after its first lesson.
 * @param {Array<{ id: string, title: string, subject: string, items: any[], lessons: Array<{ id: string }> }>} units
 * @param {Record<string, number>} progress
 */
export function gameTopics(units, progress) {
  return units.map((u) => {
    const done = u.lessons.filter((l) => progress[l.id] > 0).length;
    return {
      unitId: u.id,
      title: u.title,
      subject: u.subject,
      open: done > 0,
      finished: (progress[`${u.id}-trophy`] || 0) > 0,
      unlock: u.lessons[0]?.id,
    };
  });
}

/* ---------- GAM-06 Sorting race ---------- */

/** A unit's sorting homes that have items in them (a unit "groups" + item tags). */
export function raceBins(unit) {
  const groups = unit?.groups || [];
  return groups.filter((g) => (unit.items || []).some((i) => (i.tags || []).includes(g.id)));
}

/** A topic can race when its items sort into at least two homes. */
export const canRace = (unit) => raceBins(unit).length >= 2;

/** Items to sort in one race: 8 for Seedlings, 12 for Sprouts, 16 for Explorers and up. */
export const raceLength = (band) => (band === "seedling" ? 8 : band === "sprout" ? 12 : 16);

/**
 * One race: 2 baskets for Seedlings, up to 3 for everyone else, and a queue of items that
 * belong in them (repeated as needed, never the same item twice in a row).
 * @param {{ items: any[], groups?: any[] }} unit
 * @param {string} band
 * @param {() => number} r
 * @returns {{ bins: any[], queue: Array<{ key: string, item: any, bin: string }> }}
 */
export function raceRound(unit, band, r) {
  const bins = shuffle(raceBins(unit), r).slice(0, band === "seedling" ? 2 : 3);
  const ids = new Set(bins.map((b) => b.id));
  const pool = unit.items
    .map((item) => ({ item, bin: (item.tags || []).find((tag) => ids.has(tag)) }))
    .filter((x) => x.bin);
  const queue = [];
  let bag = [];
  while (queue.length < raceLength(band) && pool.length) {
    if (!bag.length) bag = shuffle(pool, r);
    let next = bag.shift();
    if (queue.length && next.item.id === queue[queue.length - 1].item.id && bag.length) {
      bag.push(next);
      next = bag.shift();
    }
    queue.push({ key: `${next.item.id}-${queue.length}`, item: next.item, bin: next.bin });
  }
  return { bins, queue };
}

/** How long an item takes to fall (ms), by band: it starts slow and speeds up gently. */
const RACE_PACE = { seedling: [9000, 5500], sprout: [7500, 4200], other: [6000, 3200] };

/**
 * Fall time for the next item. `pace` goes up by one for each right sort and down by one
 * for a miss (never below 0), so the race speeds up gently and a mistake only slows it.
 * The game never ends on mistakes: a missed item floats back up and falls again.
 * @param {string} band @param {number} pace
 */
export function raceFall(band, pace) {
  const [start, fastest] = RACE_PACE[band] || RACE_PACE.other;
  return Math.round(Math.max(fastest, start * 0.93 ** Math.max(0, pace)));
}

/** The race after one try: right sorts move on and speed up; a wrong basket or a drop doesn't. */
export function raceStep(state, correct) {
  if (correct) return { ...state, done: state.done + 1, pace: state.pace + 1 };
  return { ...state, misses: state.misses + 1, pace: Math.max(0, state.pace - 1) };
}
