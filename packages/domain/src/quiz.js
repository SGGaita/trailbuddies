/**
 * GAM-09 Quiz show: 10 mixed questions from the units a learner has finished, hosted by their
 * buddy; a score and a personal best. One answer per question (no second tries): it's a quiz.
 */
import { buildExercise } from "./lesson.js";
import { shuffle } from "./random.js";

export const QUIZ_LENGTH = 10;
/** Units to finish before the quiz show opens. */
export const QUIZ_UNITS = 3;
/** Question kinds the quiz draws on (they fall back to a tap question when an item can't do one). */
const KINDS = ["listen-tap", "name-it", "clue-tap"];

/** A unit counts as finished once every lesson has been played. */
export const unitDone = (unit, progress) => !!unit && unit.lessons.length > 0 && unit.lessons.every((l) => (progress[l.id] || 0) > 0);

/** The finished units (with at least three items, so there's always something to choose between). */
export const quizUnits = (units, progress) => units.filter((u) => unitDone(u, progress) && u.items.length >= 3);

/** The quiz show opens once three units are finished. */
export const canQuiz = (units, progress) => quizUnits(units, progress).length >= QUIZ_UNITS;

/**
 * Ten questions, taking turns between the finished units so they're mixed, never the same item
 * twice when there are enough.
 * @param {any[]} units finished units @param {string} band @param {() => number} r
 */
export function quizGame(units, band, r) {
  const order = shuffle(units, r);
  const used = new Set();
  const steps = [];
  for (let i = 0; steps.length < QUIZ_LENGTH && i < QUIZ_LENGTH * 4; i++) {
    const unit = order[i % order.length];
    const fresh = unit.items.filter((it) => !used.has(it.id));
    const target = shuffle(fresh.length ? fresh : unit.items, r)[0];
    used.add(target.id);
    const kind = KINDS[Math.floor(r() * KINDS.length)];
    const step = buildExercise(
      { type: kind, choices: 3 },
      { id: `q${steps.length + 1}`, next: () => target, pool: unit.items, all: unit.items, level: 2, band, r },
    );
    steps.push({ ...step, unitId: unit.id, unitTitle: unit.title });
  }
  return steps;
}

/** A learner's best quiz score so far (from their games), or null if never played. */
export function bestQuiz(games) {
  const scores = games.filter((g) => g.game === "quiz" && typeof g.score === "number").map((g) => g.score);
  return scores.length ? Math.max(...scores) : null;
}
