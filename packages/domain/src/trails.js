// BLD-11 custom trails: a grown-up chains family lessons into a mini-trail with a checkpoint
// game and a trophy at the end. Children walk it in order on Family Island.
import { customId, customUnit } from "./custom.js";

/** Lessons in a trail, a checkpoint and the name's length. */
export const TRAIL_RULES = { minLessons: 2, maxLessons: 6, maxTitle: 40 };
/** Checkpoint games; "none" ends at the trophy straight after the last lesson. */
export const CHECKPOINTS = ["jigsaw", "memory", "none"];

/**
 * @typedef {object} CustomTrail
 * @property {string} id
 * @property {string} title
 * @property {string[]} lessons    family lesson ids, in order
 * @property {"jigsaw" | "memory" | "none"} checkpoint
 * @property {string[]} assigned  learner ids
 */

const clean = (s, max) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * Tidy a trail for saving: a trimmed name, lessons once each (at most six), a known checkpoint.
 * @param {any} t @returns {CustomTrail}
 */
export function normaliseTrail(t) {
  const lessons = [...new Set((t?.lessons || []).filter((x) => typeof x === "string" && x))].slice(
    0,
    TRAIL_RULES.maxLessons,
  );
  return {
    ...t,
    id: t?.id,
    title: clean(t?.title, TRAIL_RULES.maxTitle),
    lessons,
    checkpoint: CHECKPOINTS.includes(t?.checkpoint) ? t.checkpoint : "jigsaw",
    assigned: [...new Set((t?.assigned || []).filter(Boolean))],
  };
}

/**
 * What's missing before a trail can be saved (i18n keys), given the family's lessons.
 * @param {CustomTrail} t @param {any[]} lessons
 */
export function trailProblems(t, lessons) {
  const have = new Set(lessons.map((l) => l.id));
  const out = [];
  if (!t.title) out.push("trail.needTitle");
  if (t.lessons.filter((id) => have.has(id)).length < TRAIL_RULES.minLessons) out.push("trail.needLessons");
  if (!t.assigned.length) out.push("trail.needWho");
  if (t.checkpoint !== "none" && checkpointCards(t, lessons).length < 3) out.push("trail.needCards");
  return out;
}

/** The trail's lessons that still exist, in order. @param {CustomTrail} t @param {any[]} lessons */
export const trailLessons = (t, lessons) =>
  t.lessons.map((id) => lessons.find((l) => l.id === id)).filter(Boolean);

/** Every card from the trail's lessons, once each: the checkpoint game plays with them. */
export function checkpointCards(t, lessons) {
  const seen = new Set();
  return trailLessons(t, lessons)
    .flatMap((l) => l.cards)
    .filter((c) => !seen.has(c.id) && seen.add(c.id));
}

/** The checkpoint game's topic id (game play is recorded against it). */
export const trailUnitId = (/** @type {string} */ id) => `trail-${id}`;

/** The checkpoint game's topic: the trail's cards under the trail's name. */
export function trailUnit(t, lessons) {
  const unit = customUnit({ id: t.id, title: t.title, cards: checkpointCards(t, lessons) });
  return { ...unit, id: trailUnitId(t.id) };
}

/**
 * Where a child is on a trail: each stop is done, next (open) or locked. Lessons open in order,
 * the checkpoint once every lesson is done, the trophy once the checkpoint is played.
 * @param {CustomTrail} t @param {any[]} lessons @param {Record<string, number>} progress
 * @param {{ game: string, unitId: string }[]} games the child's finished games
 */
export function trailState(t, lessons, progress, games) {
  const list = trailLessons(t, lessons);
  let open = true;
  const stops = list.map((l) => {
    const stars = progress[customId(l.id)] || 0;
    const state = stars ? "done" : open ? "next" : "locked";
    if (!stars) open = false;
    return { kind: "lesson", id: l.id, lesson: l, stars, state };
  });
  const lessonsDone = stops.every((s) => s.state === "done");
  const played = games.some((g) => g.unitId === trailUnitId(t.id));
  if (t.checkpoint !== "none")
    stops.push({
      kind: "checkpoint",
      id: `${t.id}:checkpoint`,
      game: t.checkpoint,
      state: played ? "done" : lessonsDone ? "next" : "locked",
    });
  const finished = lessonsDone && (t.checkpoint === "none" || played);
  stops.push({ kind: "trophy", id: `${t.id}:trophy`, state: finished ? "done" : "locked" });
  return { stops, finished, done: stops.filter((s) => s.kind === "lesson" && s.state === "done").length, total: list.length };
}

/** The trails for one child, with at least two lessons left in them. */
export const trailsFor = (trails, lessons, learnerId) =>
  (trails || []).filter((t) => t.assigned.includes(learnerId) && trailLessons(t, lessons).length >= TRAIL_RULES.minLessons);

/**
 * Lessons a child walks on a trail aren't shown loose as well, so they're played in order.
 * @returns {Set<string>}
 */
export function onTrails(trails, lessons, learnerId) {
  return new Set(trailsFor(trails, lessons, learnerId).flatMap((t) => t.lessons));
}

/**
 * Can this child play this lesson or checkpoint now? Lessons outside every trail always can.
 * @param {"lesson" | "checkpoint"} kind
 */
export function trailOpen(trails, lessons, learner, kind, id) {
  for (const t of trailsFor(trails, lessons, learner.id)) {
    const st = trailState(t, lessons, learner.progress || {}, learner.games || []);
    if (kind === "checkpoint" && t.id === id) return st.stops.some((s) => s.kind === "checkpoint" && s.state !== "locked");
    const stop = st.stops.find((s) => s.kind === "lesson" && s.id === id);
    if (kind === "lesson" && stop?.state === "locked") return false;
  }
  return kind === "lesson";
}
