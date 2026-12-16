/**
 * FAM-04: growing up on a birthday. Each year the buddy says happy birthday; when the new age
 * moves the learner into a new age stage, new subjects start at that stage while subjects
 * already started keep the stage they were on (their progress and level are kept).
 */
import { ageFrom, bandForAge } from "./bands.js";

/** Event type that remembers the last birthday celebrated (packages/sync EVENT_TYPES). */
export const BIRTHDAY_EVENT = "birthday_celebrated";
/** How long the family home mentions a stage change. */
export const BIRTHDAY_NOTE_DAYS = 14;

/**
 * Is there a birthday to celebrate now?
 *
 * The baseline is the learner's age when they first played (their earliest event), so a new
 * profile or a first install never celebrates a birthday that happened before the app knew them.
 *
 * @param {{ id: string, birth?: { year: number, month: number } | null, bands?: Record<string, string> }} learner
 * @param {{ type: string, learnerId: string, at: string, data?: any }[]} events all family events
 * @param {string[]} started subjects this learner has played
 * @param {Date} [now]
 * @returns {null | { age: number, band: string, previousBand: string, newStage: boolean, pin: Record<string, string> }}
 */
export function birthdayNews(learner, events, started, now = new Date()) {
  // Adults added without a birth date (ONB-08) have no birthday to celebrate.
  if (!learner?.birth?.year) return null;
  const own = events.filter((e) => e.learnerId === learner.id);
  if (!own.length) return null;
  const first = own.reduce((a, e) => (e.at < a ? e.at : a), own[0].at);
  let last = ageFrom(learner.birth, new Date(first));
  for (const e of own) if (e.type === BIRTHDAY_EVENT && Number(e.data?.age) > last) last = Number(e.data.age);
  const age = ageFrom(learner.birth, now);
  if (age <= last) return null;
  const band = safeBand(age);
  const previousBand = safeBand(last);
  if (!band || !previousBand) return null;
  const newStage = band !== previousBand;
  /** @type {Record<string, string>} */
  const pin = {};
  if (newStage) for (const s of started) if (!learner.bands?.[s]) pin[s] = previousBand;
  return { age, band, previousBand, newStage, pin };
}

/**
 * Recent stage changes for the family home: one note per learner, newest first.
 * @param {{ id: string, name: string }[]} learners
 * @param {{ type: string, learnerId: string, at: string, data?: any }[]} events
 * @param {Date} [now]
 * @returns {{ learnerId: string, name: string, band: string, at: string }[]}
 */
export function birthdayNotes(learners, events, now = new Date()) {
  const since = now.getTime() - BIRTHDAY_NOTE_DAYS * 86_400_000;
  const out = [];
  for (const l of learners) {
    const e = events
      .filter((x) => x.learnerId === l.id && x.type === BIRTHDAY_EVENT && x.data?.newStage && Date.parse(x.at) >= since)
      .sort((a, b) => (a.at < b.at ? 1 : -1))[0];
    if (e) out.push({ learnerId: l.id, name: l.name, band: e.data.band, at: e.at });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

const safeBand = (age) => {
  try {
    return bandForAge(age);
  } catch {
    return null;
  }
};
