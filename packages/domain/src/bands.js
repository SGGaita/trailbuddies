/**
 * Age bands (concept report §6.2). Age sets the starting band and the look;
 * learners can later sit at different bands per subject.
 */

/** @typedef {"seedling" | "sprout" | "explorer" | "voyager" | "trailblazer"} Band */

export const BANDS = /** @type {const} */ ([
  { id: "seedling", name: "Seedling", minAge: 3, choices: 3 },
  { id: "sprout", name: "Sprout", minAge: 5, choices: 3 },
  { id: "explorer", name: "Explorer", minAge: 7, choices: 4 },
  { id: "voyager", name: "Voyager", minAge: 9, choices: 4 },
  { id: "trailblazer", name: "Trailblazer", minAge: 13, choices: 4 },
]);

/** Youngest age the app is for. */
export const MIN_AGE = 3;

/** ONB-08: adults ("Add me too") may skip their birth date; they count as this age. */
export const ADULT_AGE = 18;

/**
 * Whole years between a birth month/year and a date. No birth date means an adult who chose
 * not to give one ("Add me too", ONB-08).
 * @param {{ year: number, month: number } | null | undefined} birth month is 1–12
 * @param {Date} [on]
 */
export function ageFrom(birth, on = new Date()) {
  if (!birth || !birth.year) return ADULT_AGE;
  let age = on.getFullYear() - birth.year;
  if (on.getMonth() + 1 < birth.month) age -= 1;
  return age;
}

/**
 * Starting band for an age. Under 3 is not allowed.
 * @param {number} age
 * @returns {Band}
 */
export function bandForAge(age) {
  if (!Number.isFinite(age) || age < MIN_AGE)
    throw new RangeError(`Trailbuddies is for ages ${MIN_AGE} and up`);
  let band = BANDS[0].id;
  for (const b of BANDS) if (age >= b.minAge) band = b.id;
  return band;
}

/** @param {number} age */
export const isAdult = (age) => age >= ADULT_AGE;

/** BUD-10: from 8 the buddy talks like a coach (grown-up tone, calmer movement). */
export const COACH_AGE = 8;
/** BUD-10: teens and adults can set their buddy to quiet. */
export const QUIET_AGE = 13;
/**
 * "partner" for adults (ONB-08, a study partner), "coach" from 8 (BUD-10), otherwise "playful".
 * @param {number} age
 */
export const buddyStyle = (age) => (age >= ADULT_AGE ? "partner" : age >= COACH_AGE ? "coach" : "playful");
/**
 * The key buddy lines are looked up by: the buddy, with ":coach" from 8 (BUD-10) and
 * ":partner" from 18 (ONB-08).
 * @param {string | null | undefined} buddy @param {number} age
 */
export const buddyVoice = (buddy, age) => {
  const style = buddyStyle(age);
  if (style === "playful") return buddy || null;
  return `${buddy || "zip"}:${style}`;
};
/** Quiet buddy (BUD-10): a teen or adult who chose it. @param {number} age @param {string | null | undefined} mode */
export const buddyQuiet = (age, mode) => age >= QUIET_AGE && mode === "quiet";

/** A PIN replaces the arithmetic gate once any learner on the account is 8 or older. */
export const needsPin = (/** @type {number[]} */ ages) => ages.some((a) => a >= 8);

/**
 * ADP-06: the band a learner works at in one subject. A grown-up (or a placement) can put a
 * learner into a different band for one subject; every other subject stays at the age band.
 * Only the lesson content and the auto level follow it: the look and the voice stay at the
 * age band, so a 5-year-old placed higher in Numbers still gets read-aloud pictures.
 * @param {{ bands?: Record<string, string> }} learner
 * @param {string} subjectId
 * @param {Band} ageBand
 * @returns {Band}
 */
export function bandFor(learner, subjectId, ageBand) {
  const own = learner?.bands?.[subjectId];
  return BANDS.some((b) => b.id === own) ? /** @type {Band} */ (own) : ageBand;
}

/**
 * The bands a grown-up can choose for one subject: from one below the age band up to the
 * top, so a child can be met where they are without skipping to work for teenagers by mistake.
 * @param {Band} ageBand
 * @returns {Band[]}
 */
export function bandChoices(ageBand) {
  const i = BANDS.findIndex((b) => b.id === ageBand);
  return BANDS.slice(Math.max(0, i - 1)).map((b) => b.id);
}

/**
 * A learner's bands with one subject changed; choosing the age band clears the override.
 * @param {Record<string, string> | undefined} bands
 * @param {string} subjectId
 * @param {string} band
 * @param {Band} ageBand
 */
export function setBand(bands, subjectId, band, ageBand) {
  const next = { ...(bands || {}) };
  if (band === ageBand || !BANDS.some((b) => b.id === band)) delete next[subjectId];
  else next[subjectId] = band;
  return next;
}
