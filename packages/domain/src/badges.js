/**
 * Badge rule engine (BDG-01). Runs on the device after every lesson and game, so badges
 * arrive instantly and offline. Rules are data (content/badges/*.json): complete, count,
 * streak, mastery, combo; manual badges are given by grown-ups. Custom badges (customBadges.js)
 * add lessons (custom lessons finished) and assignment (class work done this week).
 */
import { goalDaysWithin } from "./streak.js";
import { dayKey } from "./buddy.js";

/**
 * Everything the rules look at, worked out from a learner's derived state.
 * @param {any} s state from deriveState plus mastery, byDay (lessons per day) and goal
 */
export function badgeStats(s) {
  const lessons = s.results.filter((r) => r.kind === "lesson");
  const threeStar = Object.entries(s.progress).filter(([id, st]) => !id.endsWith("-trophy") && st >= 3).length;
  // Comebacks: items missed at some point that were later right first time twice running.
  const byItem = {};
  for (const a of [...s.answers].sort((x, y) => x.at - y.at)) (byItem[a.itemId] ||= []).push(a.firstTry);
  const comebacks = Object.values(byItem).filter((list) => {
    const miss = list.indexOf(false);
    if (miss < 0) return false;
    const after = list.slice(miss + 1);
    return after.some((v, i) => v && after[i + 1]);
  }).length;
  const kinds = new Set(s.games.map((g) => g.game));
  return {
    stars: s.stars,
    lessons: lessons.length,
    "perfect-lessons": threeStar,
    badges: s.badges.length,
    games: s.games.length,
    "no-hint-lessons": lessons.filter((r) => r.hints === 0 && r.stars >= 1).length,
    "kept-going-lessons": lessons.filter((r) => r.hints >= 3).length,
    comebacks,
    "goal-days": Object.values(s.byDay || {}).filter((n) => n >= s.goal).length,
    subjects: new Set(s.results.map((r) => r.subjectId).filter(Boolean)).size,
    "game-kinds": kinds.size,
    jigsaws: s.games.filter((g) => g.game === "jigsaw").length,
    "memory-games": s.games.filter((g) => g.game === "memory").length,
    "mastered-items": Object.values(s.mastery || {}).filter((m) => m.mastered).length,
    // BDG-05 secret badges: the same lesson played three times, and the most subjects in one day.
    "replayed-lessons": Object.values(countBy(lessons, (r) => r.lessonId)).filter((n) => n >= 3).length,
    "subjects-in-a-day": Math.max(
      0,
      ...Object.values(groupSets(lessons, (r) => dayKey(new Date(r.at)), (r) => r.subjectId)).map((set) => set.size),
    ),
  };
}

/**
 * @param {any} rule
 * @param {ReturnType<typeof badgeStats>} stats
 * @param {any} s derived state (progress, mastery, byDay, goal, now)
 * @returns {boolean}
 */
export function ruleMet(rule, stats, s) {
  switch (rule.type) {
    case "complete":
      return rule.units.every((u) => (s.progress[`${u}-trophy`] || 0) > 0);
    case "lessons": // custom lessons (Badge Studio): finished at least once
      return rule.ids.every((id) => (s.progress[id] || 0) > 0);
    case "assignment": // class badges: everything assigned this week is finished (worked out by the caller)
      return !!s.assignmentsDone;
    case "count":
      return (stats[rule.metric] || 0) >= rule.n;
    case "streak":
      return goalDaysWithin(s.byDay || {}, { goal: s.goal, window: rule.window || rule.days, now: s.now }) >= rule.days;
    case "mastery":
      return rule.items.every((id) => s.mastery?.[id]?.mastered);
    case "combo":
      return rule.op === "and"
        ? rule.all.every((r) => ruleMet(r, stats, s))
        : rule.all.some((r) => ruleMet(r, stats, s));
    default:
      return false; // manual badges are awarded by grown-ups; "never" is a rule that can't be met
  }
}

/**
 * Badges and tier upgrades newly earned now, in catalogue order.
 * @param {Array<{ id: string, rule: any }>} catalogue
 * @param {any} s derived state with mastery, byDay, goal
 */
export function newBadges(catalogue, s) {
  const stats = badgeStats(s);
  return catalogue.flatMap((badge) => {
    // A retired badge (CMS-08) can't be earned or upgraded any more; children keep it.
    if (badge.retired) return [];
    const earned = s.badges.includes(badge.id);
    if (!earned && !ruleMet(badge.rule, stats, s)) return [];
    const awards = earned ? [] : [badge];
    if (!badge.upgrades) return awards;
    let previousTier = s.badgeTiers?.[badge.id] || badge.tier;
    const tiers = ["bronze", "silver", "gold"];
    for (const tier of tiers.slice(tiers.indexOf(previousTier) + 1)) {
      const upgrade = badge.upgrades[tier];
      if (!ruleMet(upgrade.rule, stats, s)) break;
      awards.push({ ...badge, ...upgrade, tier, previousTier });
      previousTier = tier;
    }
    return awards;
  });
}

/** Treasures a badge pays (by tier, from the economy config). */
export const badgePayout = (badge, payouts) => (badge.tier ? payouts[badge.tier] : badge.reward || 0);

/** @template T @param {T[]} list @param {(x: T) => any} key */
function countBy(list, key) {
  const out = {};
  for (const x of list) if (key(x)) out[key(x)] = (out[key(x)] || 0) + 1;
  return out;
}
/** @template T @param {T[]} list @param {(x: T) => string} key @param {(x: T) => any} value */
function groupSets(list, key, value) {
  const out = {};
  for (const x of list) if (value(x)) (out[key(x)] ||= new Set()).add(value(x));
  return out;
}

/** BDG-05: secret badges show as "???" in the badge book until they're earned. */
export const isSecret = (badge) => badge?.category === "hidden";
