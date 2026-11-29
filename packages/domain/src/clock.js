/**
 * LES-13 Clock setter: the child drags the hands to show a time. Pure rules: reading a time
 * from an item, snapping the hands, the words for a time, checking and the hint.
 *
 * Times are 12-hour `{ h: 1..12, m: 0..55 }` in 5-minute steps.
 * @typedef {{ h: number, m: number }} ClockTime
 */

const NUMBER_WORDS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** Hour 1..12 from any whole number. */
export const hour12 = (h) => ((((Math.round(h) - 1) % 12) + 12) % 12) + 1;

/** Minutes snapped to the nearest 5 (0..55). */
export const snapMinute = (m) => (((Math.round(m / 5) * 5) % 60) + 60) % 60;

/** "3:30" → { h: 3, m: 30 }; null if it isn't a 12-hour time on a 5-minute step. */
export function parseTime(text) {
  const hit = /^(\d{1,2}):(\d{2})$/.exec(String(text || "").trim());
  if (!hit) return null;
  const h = Number(hit[1]);
  const m = Number(hit[2]);
  if (h < 1 || h > 12 || m > 55 || m % 5) return null;
  return { h, m };
}

/** "3:05" */
export const formatTime = ({ h, m }) => `${h}:${String(m).padStart(2, "0")}`;

/** Spoken words: "three o'clock", "half past three", "quarter to four", "ten past three". */
export function timeWords({ h, m }) {
  const name = (x) => NUMBER_WORDS[hour12(x)];
  if (m === 0) return `${name(h)} o'clock`;
  if (m === 30) return `half past ${name(h)}`;
  if (m === 15) return `quarter past ${name(h)}`;
  if (m === 45) return `quarter to ${name(h + 1)}`;
  const mins = (n) => (n === 20 ? "twenty" : n === 25 ? "twenty-five" : NUMBER_WORDS[n]);
  return m < 30 ? `${mins(m)} past ${name(h)}` : `${mins(60 - m)} to ${name(h + 1)}`;
}

/** Read a time from words like "three o'clock" or "half past six" (the inverse of timeWords). */
export function wordsToTime(text) {
  const s = String(text || "")
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .trim();
  const num = (w) => {
    const i = NUMBER_WORDS.indexOf(w);
    return i <= 0 ? (w === "twelve" ? 12 : null) : i;
  };
  let hit = /^(\w+) o'clock$/.exec(s);
  if (hit && num(hit[1])) return { h: num(hit[1]), m: 0 };
  hit = /^(half|quarter|five|ten|twenty|twenty-five) (past|to) (\w+)$/.exec(s);
  if (!hit || !num(hit[3])) return null;
  const mins = { half: 30, quarter: 15, five: 5, ten: 10, twenty: 20, "twenty-five": 25 }[hit[1]];
  if (hit[2] === "past") return { h: num(hit[3]), m: mins };
  if (hit[1] === "half") return null;
  return { h: hour12(num(hit[3]) - 1), m: 60 - mins };
}

/** The time an item shows: its `time` field, else read from its label. */
export const timeFor = (item) => (item ? parseTime(item.time) || wordsToTime(item.label) : null);

/** Hand angles in degrees, clockwise from 12. The hour hand creeps on with the minutes. */
export const handAngles = ({ h, m }) => ({ hour: ((h % 12) + m / 60) * 30, minute: m * 6 });

/** Minute from a pointer angle (degrees clockwise from 12), snapped to 5 minutes. */
export const minuteAt = (deg) => snapMinute((((deg % 360) + 360) % 360) / 6);

/** Hour from a pointer angle on the hour hand, allowing for how far on the minutes put it. */
export const hourAt = (deg, m) => hour12((((deg % 360) + 360) % 360) / 30 - m / 60);

/** Angle (degrees clockwise from 12) of point (x, y) around centre (cx, cy). */
export const angleOf = (x, y, cx, cy) => {
  const deg = (Math.atan2(x - cx, cy - y) * 180) / Math.PI;
  return (deg + 360) % 360;
};

/**
 * Move a hand by a step (the buttons). Minutes wrap and carry the hour, like a real clock.
 * @param {ClockTime} t @param {"h" | "m"} hand @param {number} d hours, or minutes (±5)
 */
export function stepClock(t, hand, d) {
  if (hand === "h") return { h: hour12(t.h + d), m: t.m };
  const total = t.m + d;
  return { h: hour12(t.h + Math.floor(total / 60)), m: ((total % 60) + 60) % 60 };
}

/**
 * Check the clock. `why` says which hand to look at: "minute" first, as that one moves the hour.
 * @param {ClockTime} set @param {ClockTime} want
 */
export function checkClock(set, want) {
  if (set.m !== want.m) return { ok: false, why: "minute" };
  if (hour12(set.h) !== hour12(want.h)) return { ok: false, why: "hour" };
  return { ok: true, why: null };
}

/** Where the hands go, in words: "Long hand on 6, short hand between 3 and 4." */
export function clockHint({ h, m }) {
  const mark = m === 0 ? 12 : m / 5;
  const short = m === 0 ? `on ${h}` : `between ${h} and ${hour12(h + 1)}`;
  return { long: mark, shortFrom: h, shortTo: m === 0 ? h : hour12(h + 1), text: `Long hand on ${mark}, short hand ${short}.` };
}

/** Where the clock starts: 12 o'clock, unless that's the answer. */
export const clockStart = (want) => (want.h === 12 && want.m === 0 ? { h: 6, m: 0 } : { h: 12, m: 0 });
