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
  // BUD-10: coach lines are said by every buddy to older learners.
  for (const [event, lines] of Object.entries(scripts.coach?.events || {}))
    lines.forEach((text, i) => push(`buddy.coach/${event}/${i}`, "buddy", text, event, VOICE_BUDDIES));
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

/* ---------- CMS-10: recordings staff upload ---------- */

export const VOICE_RULES = {
  types: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/wave", "audio/ogg", "audio/webm"],
  exts: ["mp3", "m4a", "wav", "ogg", "webm", "oga", "aac"],
  maxBytes: 2_000_000,
  maxSeconds: 30,
  rate: 22050,
};

/**
 * Why a file can't be used as a recording, before it's decoded: "type" or "size"; null when
 * it can be tried. (Its length is checked once it's decoded.)
 * @param {{ name?: string, type?: string, size: number }} file
 */
export function voiceFileProblem(file) {
  const ext = String(file.name || "").toLowerCase().split(".").pop();
  if (!VOICE_RULES.types.includes(String(file.type || "").toLowerCase()) && !VOICE_RULES.exts.includes(ext)) return "type";
  if (file.size > VOICE_RULES.maxBytes) return "size";
  return null;
}

/**
 * A mono 16-bit PCM WAV file from samples in [-1, 1] (the recording as it's uploaded: a plain
 * file with nothing but the sound, so no metadata travels).
 * @param {Float32Array | number[]} samples @param {number} rate
 * @returns {Uint8Array}
 */
export function encodeWav(samples, rate) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

/**
 * Trim silence from both ends (below `floor`), keeping a short pad so words aren't clipped.
 * @param {Float32Array} samples @param {number} rate
 */
export function trimQuiet(samples, rate, floor = 0.01) {
  let a = 0;
  let b = samples.length - 1;
  while (a < b && Math.abs(samples[a]) < floor) a++;
  while (b > a && Math.abs(samples[b]) < floor) b--;
  const pad = Math.round(rate * 0.08);
  return samples.subarray(Math.max(0, a - pad), Math.min(samples.length, b + pad + 1));
}

/* ---------- CMS-11: sound effects ---------- */

/** Every sound slot staff can set, in the order they're listed. */
export const SOUND_SLOTS = [
  "right",
  "miss",
  "done",
  "trophy",
  "badge",
  "unlock",
  "treasure",
  "tap",
  "game-start",
  "game-win",
  "game-flip",
  "game-match",
];

/** Kind sounds only: short, and never loud enough to startle a child. */
export const SOUND_RULES = { maxSeconds: 3, maxLoudDb: -9 };

/**
 * How loud a sound is: its peak and its loudest 50 ms (RMS), in dB below full scale.
 * @param {Float32Array | number[]} samples @param {number} rate
 */
export function loudness(samples, rate) {
  const win = Math.max(1, Math.round(rate * 0.05));
  let peak = 0;
  let loudest = 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    peak = Math.max(peak, Math.abs(x));
    sum += x * x;
    if (i >= win) sum -= samples[i - win] * samples[i - win];
    if (i >= win - 1) loudest = Math.max(loudest, Math.sqrt(Math.max(0, sum) / win));
  }
  if (samples.length < win) loudest = Math.sqrt(sum / Math.max(1, samples.length));
  const db = (v) => (v > 0 ? Math.round(20 * Math.log10(v) * 10) / 10 : -120);
  return { peakDb: db(peak), loudestDb: db(loudest) };
}

/**
 * Why a decoded sound can't be used: "long" or "loud"; null when it's kind.
 * @param {{ seconds: number, loudestDb: number }} s
 */
export const soundProblem = (s) => (s.seconds > SOUND_RULES.maxSeconds + 0.05 ? "long" : s.loudestDb > SOUND_RULES.maxLoudDb ? "loud" : null);

/**
 * The sound a slot plays: the published upload, or the built-in one.
 * @param {Record<string, { asset: string }>} sounds @param {string} slot
 */
export const soundFor = (sounds, slot) => (sounds?.[slot]?.asset ? { kind: "upload", asset: sounds[slot].asset } : { kind: "built-in" });

/* ---------- CMS-12: playing recordings and sounds on the device ---------- */

const norm = (text) => String(text || "").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * What a buddy's published recordings say, by the words as they are now: speak(text) finds a
 * recording by its words. A recording made for older words is left out (the device voice says
 * the new words instead), and lines with a {gap} always use the device voice.
 * @param {VoiceLine[]} lines @param {Record<string, { asset: string, hash: string }>} recordings one buddy's
 * @returns {Map<string, string>} words → asset id
 */
export function voiceIndex(lines, recordings) {
  const out = new Map();
  for (const l of lines) {
    const r = recordings?.[l.id];
    if (!r || l.gaps.length || r.hash !== wordsHash(l.text)) continue;
    if (!out.has(norm(l.text))) out.set(norm(l.text), r.asset);
  }
  return out;
}

/** The key speak() looks a line up by. @param {string} text */
export const voiceKey = norm;

/**
 * Which audio files this device should keep: every sound effect, its children's buddies' lines
 * (buddy and screen lines always; words, facts and clues only for subjects it keeps), and which
 * kept files are no longer needed.
 * @param {{ voices: Record<string, Record<string, { asset: string, seconds?: number }>>, sounds: Record<string, { asset: string }>,
 *   buddies: string[], unitSubject: (unitId: string) => string | null, subjects: string[], have: string[] }} p
 * @returns {{ want: string[], fetch: string[], drop: string[], seconds: number }}
 */
export function audioPlan({ voices = {}, sounds = {}, buddies = [], unitSubject, subjects = [], have = [] }) {
  const keep = new Set(subjects);
  const want = new Set(Object.values(sounds).map((s) => s.asset));
  let seconds = 0;
  for (const b of buddies)
    for (const [line, r] of Object.entries(voices[b] || {})) {
      const [kind, unit] = line.split("/");
      if (["word", "fact", "clue"].includes(kind) && !keep.has(unitSubject(unit))) continue;
      if (!want.has(r.asset)) seconds += r.seconds || 0;
      want.add(r.asset);
    }
  const had = new Set(have);
  return { want: [...want], fetch: [...want].filter((a) => !had.has(a)), drop: have.filter((a) => !want.has(a)), seconds: Math.round(seconds * 10) / 10 };
}
