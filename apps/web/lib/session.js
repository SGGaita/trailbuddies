import { getUnit, getReadyUnits, SHOW_DRAFTS } from "@trailbuddies/content";
import {
  trailOpen,
  buildLesson,
  buildTrophy,
  buildLegendary,
  legendaryOpen,
  buildReview,
  buildCustomLesson,
  canPlay,
  normaliseLesson,
  rng,
} from "@trailbuddies/domain";
import { createEvent } from "@trailbuddies/sync";
import { childTrail } from "./trail";

/** PAR-09: a skipped lesson opens the next one; a hidden unit doesn't play. */
const canPlayFor = (learner, unit, step) => {
  const { units, progress, start } = childTrail(unit.subject, learner);
  return canPlay(units, unit.id, step, progress, start);
};

/**
 * Plan what the player should run. Returns `{ lesson }` or `{ blocked }` with the trail to go back to.
 * @param {{ kind: "lesson" | "trophy" | "review" | "custom", unitId?: string, step?: string, subjectId?: string, id?: string, preview?: boolean }} where
 * @param {any} learner learnerView
 * @param {number} seed
 * @param {any[]} [lessons] the family's custom lessons, and lessons a teacher assigned
 * @param {{ assigned?: boolean, trails?: any[] }} [opts] `assigned`: a teacher set this unit, so its trail locks don't apply (ASN-01); `trails`: the family's custom trails (BLD-11)
 */
export function planLesson(where, learner, seed, lessons = [], { assigned = false, trails = [] } = {}) {
  const r = rng(seed);
  if (where.kind === "custom") {
    // A lesson from the Lesson Builder: for children it's assigned to, or a grown-up's preview.
    const back = where.preview ? `/family/create/lesson?id=${where.id}` : "/play/more/island";
    const custom = lessons.find((l) => l.id === where.id);
    if (!custom || (!where.preview && !(custom.assigned || []).includes(learner.id)))
      return { blocked: back };
    // BLD-11: on a custom trail, lessons open in order.
    if (!where.preview && !trailOpen(trails, lessons, learner, "lesson", custom.id)) return { blocked: back };
    const lesson = buildCustomLesson(normaliseLesson(custom), {
      level: learner.levelFor("family"),
      band: learner.band,
      r,
    });
    return { lesson, back, custom };
  }
  if (where.kind === "review") {
    const units = getReadyUnits(where.subjectId);
    const lesson = buildReview(units, learner.reviewDue(where.subjectId), {
      level: learner.levelFor(where.subjectId),
      band: learner.bandFor?.(where.subjectId) ?? learner.band,
      r,
    });
    return lesson ? { lesson } : { blocked: `/play/trail/${where.subjectId}` };
  }
  const unit = getUnit(where.unitId);
  if (!unit) return { blocked: "/play/map" };
  // CNT-04: outside production a grown-up can preview any unit from /review, locks or not.
  // CMS-04: staff preview a draft from the content admin, in production too.
  const reviewing = !!where.preview && (SHOW_DRAFTS || !!where.admin);
  const back = where.admin
    ? `/admin/content/unit?id=${encodeURIComponent(unit.id)}`
    : reviewing
      ? "/review"
      : `/play/trail/${unit.subject}`;
  // ADP-07: a finished unit can be replayed at the next band's settings.
  if (where.step === "legendary") {
    const open = reviewing || legendaryOpen(unit, childTrail(unit.subject, learner).progress);
    if (!open) return { blocked: back };
    const band = learner.bandFor?.(unit.subject) ?? learner.band;
    return { lesson: buildLegendary(unit, { band, r }), back };
  }
  const step = where.step === "trophy" ? "trophy" : Number(where.step);
  if (step !== "trophy" && !(step >= 1 && step <= unit.lessons.length)) return { blocked: back };
  if (
    !reviewing &&
    !(assigned && step !== "trophy") &&
    !canPlayFor(learner, unit, step)
  )
    return { blocked: back };
  const opts = { level: learner.levelFor(unit.subject), band: learner.bandFor?.(unit.subject) ?? learner.band, r };
  const lesson = step === "trophy" ? buildTrophy(unit, opts) : buildLesson(unit, step - 1, opts);
  return { lesson, back };
}

/**
 * Events for a finished (or left-early) lesson. Answers are always kept; the lesson only
 * counts, and treasures are only earned, when every question was answered.
 * @param {string} learnerId
 * @param {import("@trailbuddies/domain").Lesson} lesson
 * @param {ReturnType<typeof import("@trailbuddies/domain").lessonOutcome>} outcome
 * @param {{ durationSec: number, now?: Date }} opts
 */
export function completionEvents(learnerId, lesson, outcome, { durationSec, now = new Date() }) {
  const base = { lessonId: lesson.id, unitId: lesson.unitId, subjectId: lesson.subjectId };
  const events = outcome.answers.map((a) =>
    createEvent(
      "item_answered",
      learnerId,
      { ...base, itemId: a.itemId, stepId: a.stepId, firstTry: a.firstTry },
      now,
    ),
  );
  if (!outcome.complete) return events;
  if (!outcome.treasures) {
    // Over today's cap: the lesson still counts (and its stars), quietly with no treasures.
    events.push(
      createEvent(
        "lesson_completed",
        learnerId,
        {
          ...base,
          kind: lesson.kind,
          stars: outcome.stars,
          firstTry: outcome.firstTry,
          total: outcome.total,
          hints: outcome.hints,
          level: lesson.level,
          durationSec,
        },
        now,
      ),
    );
    return events;
  }
  events.push(
    createEvent(
      "lesson_completed",
      learnerId,
      {
        ...base,
        kind: lesson.kind,
        stars: outcome.stars,
        firstTry: outcome.firstTry,
        total: outcome.total,
        hints: outcome.hints,
        level: lesson.level,
        durationSec,
      },
      now,
    ),
    createEvent(
      "treasure_earned",
      learnerId,
      { amount: outcome.treasures, reason: lesson.kind, lessonId: lesson.id },
      now,
    ),
  );
  return events;
}
