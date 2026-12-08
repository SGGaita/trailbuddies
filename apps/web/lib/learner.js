import { deriveState, activity } from "@trailbuddies/sync";
import {
  ageFrom,
  bandForAge,
  bandFor as subjectBand,
  effectiveLevel,
  settingFor,
  foldMastery,
  dueForReview,
  isAdult,
  buddyStyle,
  buddyVoice,
  buddyQuiet,
  QUIET_AGE,
  lessonsByDay,
  streakInfo,
} from "@trailbuddies/domain";
import { getReadyUnits, economy } from "@trailbuddies/content";

/** Earning reasons that count toward the daily cap. */
const CAPPED = new Set(["lesson", "trophy", "review", "game", "custom"]);

/**
 * Compose a learner's view from their profile and the event log: progress, treasures,
 * mastery, today's goal, week minutes, band and the difficulty level per subject.
 * Pure (no React), so it can be tested and reused by the mobile app.
 * @param {any} learner profile
 * @param {any[]} events whole family event log
 * @param {Date} [now]
 */
export function learnerView(learner, events, now = new Date(), { goal = 2 } = {}) {
  const state = deriveState(events, learner.id);
  const act = activity(state.results, now);
  const mastery = foldMastery(state.answers);
  const age = ageFrom(learner.birth, now);
  const band = bandForAge(age);
  /** ADP-06: the band for one subject's lessons (the look and voice stay at `band`). @param {string} subjectId */
  const bandFor = (subjectId) => subjectBand(learner, subjectId, band);
  /** @param {string} subjectId */
  const levelFor = (subjectId) =>
    effectiveLevel(
      settingFor(learner, subjectId),
      bandFor(subjectId),
      state.results.filter((r) => r.subjectId === subjectId && r.kind === "lesson").map((r) => r.stars),
    );
  /** Items in a subject that need review now. @param {string} subjectId */
  const reviewDue = (subjectId) =>
    dueForReview(
      mastery,
      now.getTime(),
      getReadyUnits(subjectId).flatMap((u) => u.items.map((i) => i.id)),
    );
  const byDay = lessonsByDay(state.results);
  const streak = streakInfo(byDay, { goal, restDays: economy.restDaysPerWeek, now });
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  // Earnings that count toward the daily cap (badges and grown-up gifts don't).
  const earnedToday = state.earnings
    .filter((e) => e.at >= todayStart && CAPPED.has(e.reason))
    .reduce((n, e) => n + e.amount, 0);
  // Only items the learner still owns are worn (a reversed purchase comes off).
  const outfit = Object.fromEntries(
    Object.entries(learner.outfit || {}).filter(([, id]) => state.owned.includes(id)),
  );
  return {
    ...learner,
    ...state,
    outfit,
    outfitChosen: learner.outfit || {},
    byDay,
    streak,
    goal,
    earnedToday,
    mastery,
    age,
    band,
    adult: isAdult(age),
    // BUD-10: from 8 the buddy talks like a coach; teens and adults can make it quiet.
    buddyStyle: buddyStyle(age),
    voice: buddyVoice(learner.buddy, age),
    canQuiet: age >= QUIET_AGE,
    quietBuddy: buddyQuiet(age, learner.buddyMode),
    today: act.lessonsToday,
    minutes: act.minutesToday,
    // PAR-04: today's lessons, for break reminders.
    todayResults: state.results.filter((r) => r.at >= new Date(now).setHours(0, 0, 0, 0)),
    // OFF-02: subjects this learner has played, kept on the device for offline use.
    subjectsStarted: [...new Set(state.results.map((r) => r.subjectId).filter(Boolean))],
    week: act.week,
    bandFor,
    levelFor,
    reviewDue,
  };
}

const PREVIEW_AGE = { seedling: 4, sprout: 6, explorer: 8, voyager: 10, trailblazer: 13 };
/**
 * CMS-04: a stand-in child for staff previewing a draft unit (no family needed, nothing is
 * saved). Their age matches the unit's band so lessons are built as that child would get them.
 * @param {string} [band]
 */
export function previewLearner(band = "sprout", now = new Date()) {
  const age = PREVIEW_AGE[band] ?? 6;
  return learnerView(
    { id: "preview", name: "Preview", birth: { year: now.getFullYear() - age, month: 1 }, color: "leaf", buddy: "zip", outfit: {}, interests: [], placement: {}, difficulty: "auto" },
    [],
    now,
  );
}
