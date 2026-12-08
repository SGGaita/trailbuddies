/**
 * CMS-09: every line the app speaks, in one list, with a stable id, so staff can see what
 * needs a recording for each buddy. Pure: the caller passes the buddy scripts, the units and
 * the screen instructions (i18n keys read aloud to non-readers).
 *
 * Ids follow the content, not the wording: editing a line's words keeps its id and marks
 * its recordings out of date (they remember the words they were recorded for).
 */

export const VOICE_BUDDIES = ["zip", "tumi", "jumbo", "kiki"];

/** Screen instructions that are read aloud (i18n keys). Lesson prompts are built from these words. */
export const SPOKEN_KEYS = [
  "start.checkThanks",
  "stretch.title",
  "stretch.done",
  "trail.planned",
  "trail.allDone",
  "pictures.tryAgain",
  "pictures.hintSay",
  "classroom.asked",
  "classroom.askOffline",
  "games.quizLockedSay",
];

/** The {gaps} in a line ("You earned the {badge} badge!" → ["badge"]). @param {string} text */
export const gapsIn = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

/**
 * @typedef {object} VoiceLine
 * @property {string} id stable: "buddy/lesson.correct/0", "buddy.zip/hello/1", "word/<unit>/<item>", "screen/<key>"
 * @property {"buddy" | "word" | "fact" | "clue" | "screen"} kind
 * @property {string} text the words as they are now
 * @property {string} where a short place: the event, the unit or the screen
 * @property {string[]} buddies who says it (an own line belongs to one buddy)
 * @property {string[]} gaps placeholders that need their word recorded too
 */

/**
 * Every spoken line.
 * @param {{ scripts: { all: any, [buddy: string]: any }, units: any[], screens: Record<string, string> }} src
 * @returns {VoiceLine[]}
 */
export function voiceLines({ scripts, units, screens }) {
  const out = [];
  const push = (id, kind, text, where, buddies) => out.push({ id, kind, text, where, buddies, gaps: gapsIn(text) });
  for (const [event, lines] of Object.entries(scripts.all?.events || {}))
    lines.forEach((text, i) => {
      // A shared line is said by every buddy that hasn't its own lines for that event.
      const by = VOICE_BUDDIES.filter((b) => !scripts[b]?.events?.[event]?.length);
      if (by.length) push(`buddy/${event}/${i}`, "buddy", text, event, by);
    });
  for (const b of VOICE_BUDDIES)
    for (const [event, lines] of Object.entries(scripts[b]?.events || {})) lines.forEach((text, i) => push(`buddy.${b}/${event}/${i}`, "buddy", text, event, [b]));
  for (const u of units)
    for (const it of u.items || []) {
      push(`word/${u.id}/${it.id}`, "word", it.say || it.label, u.title, VOICE_BUDDIES);
      if (it.fact) push(`fact/${u.id}/${it.id}`, "fact", it.fact, u.title, VOICE_BUDDIES);
      if (it.clue) push(`clue/${u.id}/${it.id}`, "clue", it.clue, u.title, VOICE_BUDDIES);
    }
  for (const key of SPOKEN_KEYS) if (screens[key]) push(`screen/${key}`, "screen", screens[key], key, VOICE_BUDDIES);
  return out;
}

/** A short fingerprint of a line's words, kept with each recording to spot out-of-date ones. @param {string} text */
export function wordsHash(text) {
  let h = 5381;
  for (const ch of String(text).trim().replace(/\s+/g, " ")) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0;
  return h.toString(36);
}

/**
 * A line's recording state for one buddy: "yes", "old" (recorded for other words), "no",
 * or "na" when that buddy never says the line.
 * @param {VoiceLine} line @param {string} buddy
 * @param {Record<string, Record<string, { hash: string }>>} recordings by line id, then buddy
 */
export function recordingState(line, buddy, recordings = {}) {
  if (!line.buddies.includes(buddy)) return "na";
  const r = recordings[line.id]?.[buddy];
  if (!r) return "no";
  return r.hash === wordsHash(line.text) ? "yes" : "old";
}

/**
 * Lines matching a search and a filter ("all", "missing:<buddy>", "kind:<kind>", "gaps"),
 * with the count recorded for a buddy among the lines that buddy says.
 * @param {VoiceLine[]} lines
 * @param {{ q?: string, filter?: string, recordings?: any }} opts
 */
export function findLines(lines, { q = "", filter = "all", recordings = {} } = {}) {
  const needle = q.trim().toLowerCase();
  const [kind, arg] = filter.split(":");
  const shown = lines.filter((l) => {
    if (needle && !`${l.text} ${l.where} ${l.id}`.toLowerCase().includes(needle)) return false;
    if (kind === "missing") return l.buddies.includes(arg) && recordingState(l, arg, recordings) !== "yes";
    if (kind === "kind") return l.kind === arg;
    if (kind === "gaps") return l.gaps.length > 0;
    return true;
  });
  const of = (b) => {
    const said = lines.filter((l) => l.buddies.includes(b));
    return { recorded: said.filter((l) => recordingState(l, b, recordings) === "yes").length, total: said.length };
  };
  return { shown, counts: Object.fromEntries(VOICE_BUDDIES.map((b) => [b, of(b)])) };
}
