/**
 * ADP-07 Legendary replay: a finished unit can be played again at the next band's settings
 * (the hardest level, more questions) for bonus treasures. It never changes the unit's own
 * stars or the trail; its best stars are kept under "<unit>-legendary".
 */
import { BANDS } from "./bands.js";
import { trophyId } from "./progress.js";
import { buildTrophy } from "./lesson.js";

export const legendaryId = (/** @type {string} */ unitId) => `${unitId}-legendary`;

/** Questions in a legendary round. */
export const LEGENDARY_LENGTH = 8;

/**
 * The band after this one; the top band stays the top band.
 * @param {string} band
 */
export function nextBand(band) {
  const i = BANDS.findIndex((b) => b.id === band);
  if (i < 0) return band;
  return BANDS[Math.min(i + 1, BANDS.length - 1)].id;
}

/**
 * A unit opens for Legendary once every lesson and its trophy are done. Takes a content unit
 * (`lessons`) or a trail unit (`lessonIds`).
 * @param {{ id: string, lessons?: Array<{ id: string }>, lessonIds?: string[] }} unit
 * @param {Record<string, number>} progress best stars by lesson id
 */
export function legendaryOpen(unit, progress) {
  if (!unit) return false;
  const ids = unit.lessonIds ?? (unit.lessons || []).map((l) => l.id);
  return ids.length > 0 && ids.every((id) => (progress[id] || 0) > 0) && (progress[trophyId(unit.id)] || 0) > 0;
}

/**
 * The legendary round: the unit's whole mix at level 3 and the next band up.
 * @param {any} unit
 * @param {{ band: string, r: () => number }} opts band is the learner's band for this subject
 */
export function buildLegendary(unit, { band, r }) {
  const up = nextBand(band);
  const round = buildTrophy(unit, { level: 3, band: up, r, length: LEGENDARY_LENGTH });
  return {
    ...round,
    id: legendaryId(unit.id),
    kind: /** @type {const} */ ("legendary"),
    title: `${unit.title}: Legendary`,
    band: up,
    steps: round.steps.map((s, i) => ({ ...s, id: `${legendaryId(unit.id)}-ex${i + 1}` })),
  };
}
