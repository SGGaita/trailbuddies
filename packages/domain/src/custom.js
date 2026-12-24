/**
 * Custom lessons from the Lesson Builder (BLD-01..09, GAM-02). A grown-up makes cards
 * (a word plus a photo, a library picture or neither, an optional voice clip and an
 * optional group) and picks a template; the lesson is generated from the cards each time
 * it's played, so editing a lesson never breaks progress: card ids are stable, new cards
 * just appear in the next session.
 */
import { shuffle } from "./random.js";
import { buildExercise } from "./lesson.js";
import { DRAW_LIMITS, GLYPHS, TRACE_LIBRARY, textGlyph } from "./trace.js";

/** @typedef {import("./random.js").Rng} Rng */
/**
 * @typedef {object} Card
 * @property {string} id      stable for the life of the card
 * @property {string} label   the word on the card
 * @property {string} [emoji] a library picture
 * @property {string} [photo] media asset id of a photo
 * @property {string} [voice] media asset id of a voice clip
 * @property {string} [group] category for 'Sort into groups'
 * @property {string} [fact]  a fun fact the buddy says after the word when the card is met
 * @property {number} [number] how many are in the picture, for counting (BLD-03)
 * @property {CardTrace} [trace] something to trace (BLD-17)
 */
/**
 * @typedef {{ strokes: number[][][] } | { shape: string } | { text: string }} CardTrace
 * A drawing (points in the 100-unit box, already normalised), a library shape, or a word or
 * name to trace from the app's letter paths. Only points are kept, never a picture.
 */
/**
 * @typedef {object} LessonOptions grown-up settings for a custom lesson (BLD-06)
 * @property {string} [band]        age band to pitch it at; default: each child's own
 * @property {number} [activities]  3-8 activities after the intro
 * @property {"full" | "light" | "none"} [hints]
 * @property {string[]} [games]     games corner games this lesson's cards unlock
 * @property {QuizQuestion[]} [quiz] the questions of a Quiz lesson, in order (BLD-05)
 */
/**
 * @typedef {{ id: string, q: string, answers: string[], right: string }} QuizQuestion
 * A question with 2-4 of the lesson's cards as answers; `right` is the card id of the right one.
 */
/**
 * @typedef {object} CustomLesson
 * @property {string} id
 * @property {string} title
 * @property {"learn" | "sort" | "puzzle" | "order" | "count" | "spell" | "quiz"} template
 * @property {Card[]} cards
 * @property {string[]} assigned  learner ids
 * @property {string} [question]  picture puzzle: asked after the jigsaw
 * @property {string} [puzzleCard] picture puzzle: the card whose photo is the jigsaw
 * @property {number} [version]
 * @property {LessonOptions} [options]
 */

export const TEMPLATES = /** @type {const} */ (["learn", "sort", "puzzle", "order", "count", "spell", "quiz"]);
export const CARD_LIMITS = { min: 3, max: 12 };
export const LIMITS = { title: 60, label: 40, question: 80, group: 24, fact: 120, traceText: 12 };
export const NUMBER_MAX = 20;
/** BLD-05 quiz: questions per lesson and answers per question. */
export const QUIZ = { max: 10, answers: { min: 2, max: 4 } };
/** BLD-05 spelling: letters only, short enough to build with tiles on a phone. */
export const canSpell = (/** @type {string} */ word) => /^[a-z]{2,10}$/i.test(String(word || "").trim());
export const ACTIVITIES = { min: 3, max: 8 };
export const HINTS = /** @type {const} */ (["full", "light", "none"]);
export const LESSON_GAMES = ["memory", "jigsaw"];
const BANDS = ["seedling", "sprout", "explorer", "voyager", "trailblazer"];

/**
 * Tidy lesson settings: unknown values are dropped so the defaults apply.
 * @param {LessonOptions | undefined} o
 * @returns {LessonOptions}
 */
export function normaliseOptions(o = {}) {
  const out = {};
  if (BANDS.includes(o.band)) out.band = o.band;
  const n = Math.round(Number(o.activities));
  if (Number.isFinite(n) && n >= ACTIVITIES.min && n <= ACTIVITIES.max) out.activities = n;
  if (HINTS.includes(o.hints)) out.hints = o.hints;
  if (Array.isArray(o.quiz) && o.quiz.length) out.quiz = o.quiz;
  if (Array.isArray(o.games)) out.games = LESSON_GAMES.filter((g) => o.games.includes(g));
  return out;
}
/** Prefix of a custom lesson's id in progress keys, events and routes. */
export const customId = (/** @type {string} */ id) => `custom-${id}`;
export const isCustomId = (/** @type {string} */ id) => typeof id === "string" && id.startsWith("custom-");

const clean = (s, max) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * BLD-17: a card's tracing, tidied for saving; null when there's nothing usable.
 * @param {any} t
 * @returns {CardTrace | null}
 */
export function cleanTrace(t) {
  if (!t || typeof t !== "object") return null;
  if (typeof t.shape === "string" && TRACE_LIBRARY[t.shape]) return { shape: t.shape };
  if (typeof t.text === "string") {
    const text = clean(t.text, LIMITS.traceText).replace(/[^A-Za-z ]/g, "").trim();
    return textGlyph(text) ? { text } : null;
  }
  if (Array.isArray(t.strokes)) {
    const strokes = t.strokes
      .slice(0, DRAW_LIMITS.strokes)
      .map((s) =>
        (Array.isArray(s) ? s : [])
          .slice(0, DRAW_LIMITS.points)
          .filter((p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && v >= 0 && v <= 100))
          .map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]),
      )
      .filter((s) => s.length >= 2);
    return strokes.length ? { strokes } : null;
  }
  return null;
}

/** The strokes a card's tracing makes, in the 100-unit box. @param {CardTrace | undefined} t */
export function traceStrokesOf(t) {
  if (!t) return null;
  if ("shape" in t) return TRACE_LIBRARY[t.shape] || null;
  if ("text" in t) return textGlyph(t.text);
  return t.strokes?.length ? t.strokes : null;
}

/** Distinct groups across the cards, in first-seen order. @param {Card[]} cards */
export function groupsOf(cards) {
  const seen = new Map();
  cards.forEach((c) => {
    const g = clean(c.group, LIMITS.group);
    if (g && !seen.has(g.toLowerCase())) seen.set(g.toLowerCase(), g);
  });
  return [...seen.values()];
}

/** A card that says how many things are in its picture (1-20). */
const countable = (c) => c.number !== "" && c.number !== null && Number.isInteger(Number(c.number)) && Number(c.number) >= 1 && Number(c.number) <= NUMBER_MAX;

/**
 * BLD-05: the finished questions of a quiz, tidied: trimmed text, answers that are still cards
 * in the lesson, and a right answer among them. Unfinished questions are left out.
 * @param {QuizQuestion[] | undefined} quiz @param {{ id: string }[]} cards
 * @returns {QuizQuestion[]}
 */
export function cleanQuiz(quiz, cards) {
  const ids = new Set(cards.map((c) => c.id));
  return (quiz || [])
    .slice(0, QUIZ.max)
    .map((x) => ({
      id: x.id,
      q: clean(x.q, LIMITS.question),
      answers: [...new Set(x.answers || [])].filter((a) => ids.has(a)).slice(0, QUIZ.answers.max),
      right: x.right,
    }))
    .filter((x) => x.id && x.q && x.answers.length >= QUIZ.answers.min && x.answers.includes(x.right));
}

/**
 * BLD-05: a typed spelling list as cards, one word per line (or separated by commas). Repeats are
 * dropped, also of words that already have a card.
 * @param {string} text @param {() => string} makeId @param {{ label: string }[]} [have] cards already in the lesson
 * @returns {{ cards: Card[], left: number }} left: words that didn't fit
 */
export function wordsToCards(text, makeId, have = []) {
  const seen = new Set(have.map((c) => c.label.toLowerCase()));
  const words = String(text || "")
    .split(/[\n,;]+/)
    .map((w) => clean(w, LIMITS.label))
    .filter((w) => w && !seen.has(w.toLowerCase()) && seen.add(w.toLowerCase()));
  const room = Math.max(0, CARD_LIMITS.max - have.length);
  return { cards: words.slice(0, room).map((label) => ({ id: makeId(), label })), left: Math.max(0, words.length - room) };
}

/** Move a card up (-1) or down (+1); the list order is the answer in Put in order. */
export function moveCard(cards, index, by) {
  const to = index + by;
  if (!cards[index] || to < 0 || to >= cards.length) return cards;
  const out = [...cards];
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

/**
 * Can this template be played with these cards? Returns null when it can, or what's missing
 * so the builder can say what to add (BLD-04 scenario 2).
 * @param {Card[]} cards
 * @param {string} template
 * @param {QuizQuestion[]} [quiz]
 * @returns {null | { need: "cards" | "groups" | "photo" | "group-each" | "number-each" | "spell-each" | "questions" | "question-each", n: number }}
 */
export function templateProblem(cards, template, quiz = []) {
  if (cards.length < CARD_LIMITS.min) return { need: "cards", n: CARD_LIMITS.min - cards.length };
  if (template === "sort") {
    const groups = groupsOf(cards);
    if (groups.length < 2) return { need: "groups", n: 2 - groups.length };
    const missing = cards.filter((c) => !clean(c.group, LIMITS.group)).length;
    if (missing) return { need: "group-each", n: missing };
  }
  if (template === "puzzle" && !cards.some((c) => c.photo)) return { need: "photo", n: 1 };
  if (template === "count") {
    const missing = cards.filter((c) => !countable(c)).length;
    if (missing) return { need: "number-each", n: missing };
  }
  if (template === "spell") {
    const bad = cards.filter((c) => !canSpell(c.label)).length;
    if (bad) return { need: "spell-each", n: bad };
  }
  if (template === "quiz") {
    if (!quiz?.length) return { need: "questions", n: 1 };
    const unfinished = quiz.length - cleanQuiz(quiz, cards).length;
    if (unfinished) return { need: "question-each", n: unfinished };
  }
  return null;
}

/**
 * Tidy a lesson for saving: trimmed text, unique card ids, at most 12 cards, a valid
 * template and a puzzle card that exists. Never changes a card's id.
 * @param {CustomLesson} lesson
 * @returns {CustomLesson}
 */
export function normaliseLesson(lesson) {
  const seen = new Set();
  const cards = (lesson.cards || [])
    .filter((c) => c && c.id && !seen.has(c.id) && seen.add(c.id))
    .map((c) => {
      const out = { id: c.id, label: clean(c.label, LIMITS.label) };
      if (c.emoji) out.emoji = c.emoji;
      if (c.photo) out.photo = c.photo;
      if (c.voice) out.voice = c.voice;
      const g = clean(c.group, LIMITS.group);
      if (g) out.group = g;
      const fact = clean(c.fact, LIMITS.fact);
      if (fact) out.fact = fact;
      const trace = cleanTrace(c.trace);
      if (trace) out.trace = trace;
      const n = Number(c.number);
      if (c.number !== undefined && c.number !== null && c.number !== "" && Number.isInteger(n) && n >= 0 && n <= NUMBER_MAX)
        out.number = n;
      return out;
    })
    .filter((c) => c.label)
    .slice(0, CARD_LIMITS.max);
  const template = TEMPLATES.includes(lesson.template) ? lesson.template : "learn";
  const photoCards = cards.filter((c) => c.photo);
  const { quiz: asked, ...options } = normaliseOptions(lesson.options);
  const quiz = template === "quiz" ? cleanQuiz(asked, cards) : [];
  const puzzleCard =
    template === "puzzle"
      ? (photoCards.find((c) => c.id === lesson.puzzleCard) || photoCards[0])?.id
      : undefined;
  return {
    id: lesson.id,
    title: clean(lesson.title, LIMITS.title) || "My lesson",
    template,
    cards,
    assigned: [...new Set(lesson.assigned || [])],
    ...(template === "puzzle"
      ? { question: clean(lesson.question, LIMITS.question) || "What is this?", puzzleCard }
      : {}),
    version: lesson.version || 1,
    options: { ...options, ...(quiz.length ? { quiz } : {}) },
  };
}

/**
 * Next version after an edit: the version goes up when the cards or the template change,
 * so a device can tell its cached copy is out of date. Card ids carry over untouched.
 * @param {CustomLesson} before
 * @param {CustomLesson} after
 */
export function nextVersion(before, after) {
  if (!before) return 1;
  const key = (l) => JSON.stringify([l.template, l.question, l.puzzleCard, l.cards, l.options || {}]);
  return key(before) === key(after) ? before.version || 1 : (before.version || 1) + 1;
}

/** Card → lesson item. Groups become tags so the sort exercise can use them. */
const toItem = (/** @type {Card} */ c) => ({
  id: c.id,
  label: c.label,
  say: c.label,
  emoji: c.emoji || (c.photo ? "" : "⭐"),
  ...(c.photo ? { photo: c.photo } : {}),
  ...(c.voice ? { voice: c.voice } : {}),
  ...(c.group ? { tags: [`g:${c.group.toLowerCase()}`] } : {}),
  ...(c.fact ? { fact: c.fact } : {}),
  ...(typeof c.number === "number" ? { number: c.number } : {}),
  ...(traceStrokesOf(c.trace) ? { traceStrokes: traceStrokesOf(c.trace) } : {}),
  ...(c.trace && "text" in c.trace ? { traceText: c.trace.text } : {}),
});

/** The custom lesson as a unit, so the regular exercise builders can use it. */
export function customUnit(/** @type {CustomLesson} */ lesson) {
  const items = lesson.cards.map(toItem);
  const groups = groupsOf(lesson.cards).map((g) => ({
    id: `g:${g.toLowerCase()}`,
    label: g,
    say: g,
    emoji: "🧺",
  }));
  return { id: customId(lesson.id), subject: "family", title: lesson.title, items, groups };
}

/** Exercises per template. 'Learn the names': explore → listen & tap → match → name it. */
export const TEMPLATE_STEPS = {
  learn: ["listen-tap", "listen-tap", "match", "name-it", "name-it"],
  sort: ["listen-tap", "sort", "sort"],
};

/**
 * The activity types for a lesson: the template's pattern, with a counting activity when
 * at least two cards have a number, stretched or cut to the grown-up's activity count.
 * @param {CustomLesson} lesson
 */
export function activityTypes(lesson) {
  const base = [...(TEMPLATE_STEPS[lesson.template] || TEMPLATE_STEPS.learn)];
  if (lesson.cards.filter((c) => typeof c.number === "number").length >= 2) base.splice(2, 0, "count");
  // BLD-17: one trace activity for each card with tracing (up to 3), early so it's never cut.
  const traced = lesson.cards.filter((c) => traceStrokesOf(c.trace)).length;
  base.splice(1, 0, ...Array(Math.min(3, traced)).fill("trace"));
  const n = lesson.options?.activities || base.length;
  return Array.from({ length: n }, (_, i) => base[i % base.length]);
}

/**
 * Generate a playable lesson from a custom lesson.
 * @param {CustomLesson} lesson
 * @param {{ level: number, band: string, r: Rng }} opts
 * @returns {import("./lesson.js").Lesson}
 */
export function buildCustomLesson(lesson, { level: childLevel, band: childBand, r }) {
  const opts = normaliseOptions(lesson.options);
  // BLD-06: a grown-up's band wins; Seedling questions keep to 2-3 choices.
  const band = opts.band || childBand;
  const level = band === "seedling" ? Math.min(childLevel, 2) : childLevel;
  const unit = customUnit(lesson);
  const id = unit.id;
  const all = unit.items;
  const base = { id, unitId: id, subjectId: "family", kind: "custom", title: lesson.title, level, hints: opts.hints || "full" };

  if (lesson.template === "puzzle") {
    // GAM-02: a jigsaw of the photo, then the grown-up's question with picture choices.
    const target = all.find((i) => i.id === lesson.puzzleCard) || all.find((i) => i.photo) || all[0];
    const others = shuffle(
      all.filter((i) => i.id !== target.id),
      r,
    ).slice(0, Math.min(3, Math.max(1, level)));
    const options = shuffle([target, ...others], r);
    const question = lesson.question || "What is this?";
    return {
      ...base,
      steps: [
        {
          id: `${id}-jigsaw`,
          type: "jigsaw",
          prompt: "Put the picture back together!",
          say: "Let's make the picture!",
          target,
          itemIds: [],
          extra: { side: band === "seedling" ? 2 : 3 },
        },
        {
          id: `${id}-ask`,
          type: "listen-tap",
          prompt: question,
          say: question,
          target,
          options,
          itemIds: [target.id],
        },
      ],
    };
  }

  if (BUILDERS[lesson.template]) return { ...base, steps: BUILDERS[lesson.template](lesson, { id, all, level, r, n: opts.activities }) };

  // Explore every card first (up to 6 at once so the intro stays short).
  const intro = shuffle(all, r).slice(0, Math.min(all.length, 6));
  let queue = shuffle(all, r);
  const next = () => {
    if (!queue.length) queue = shuffle(all, r);
    return queue.shift();
  };
  const types = activityTypes(lesson);
  // BLD-17: each card with tracing is traced once before any repeats.
  const toTrace = shuffle(all.filter((i) => i.traceStrokes), r);
  const nextTrace = () => toTrace.shift();
  const steps = [
    {
      id: `${id}-intro`,
      type: "intro",
      prompt: "Let's meet them first. Tap each one!",
      say: `Let's meet them first. ${intro.map((i) => i.say).join(", ")}. Tap each one to hear it!`,
      items: intro,
      itemIds: intro.map((i) => i.id),
    },
    ...types.map((type, i) =>
      buildExercise(
        { type },
        { id: `${id}-ex${i + 1}`, next, nextTrace, pool: all, all, level, band, r, groups: unit.groups },
      ),
    ),
  ];
  return { ...base, steps: steps.flatMap(spellTrace) };
}

const NUMBER_NAMES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const ALPHABET = [..."abcdefghijklmnopqrstuvwxyz"];
/** A card without a picture shows its word, never the stand-in star. */
const plain = (item, cards) => {
  const c = cards.find((x) => x.id === item.id);
  const out = { ...item, emoji: c?.emoji || "" };
  delete out.number;
  return out;
};
/** `n` entries of a list, going round again when it's short. */
const cycle = (list, n) => Array.from({ length: n }, (_, i) => list[i % list.length]);

/** BLD-05 Put in order: the cards' own order is the answer. Meet them in order, then rebuild it. */
function orderSteps(lesson, { id, all, level, r, n = 4 }) {
  const items = all.map((i) => plain(i, lesson.cards));
  const met = items.slice(0, 6);
  const biggest = Math.min(items.length, level + 3, 6);
  const say = "Put them in order. What comes first?";
  return [
    {
      id: `${id}-intro`,
      type: "intro",
      prompt: "This is the order. Tap each one!",
      say: `This is the order. ${met.map((i) => i.say).join(", then ")}. Tap each one to hear it!`,
      items: met,
      itemIds: met.map((i) => i.id),
    },
    ...Array.from({ length: n }, (_, k) => {
      const size = Math.min(biggest, 3 + k);
      // Any cards, but always in the grown-up's order.
      const picked = new Set(shuffle(items, r).slice(0, size).map((i) => i.id));
      const chosen = items.filter((i) => picked.has(i.id));
      let options = shuffle(chosen, r);
      if (options.every((o, i) => o === chosen[i])) options = [...options.slice(1), options[0]];
      return { id: `${id}-ex${k + 1}`, type: "sequence", prompt: say, say, items: chosen, options, itemIds: chosen.map((i) => i.id), extra: { mode: "cards" } };
    }),
  ];
}

/** BLD-05 Count: how many are in each card's picture? */
function countSteps(lesson, { id, all, level, r, n }) {
  const items = shuffle(all.filter((i) => countable(i)), r);
  return cycle(items, n || Math.max(4, Math.min(items.length, 8))).map((item, k) => {
    const right = item.number;
    const near = shuffle([1, 2, 3, -1, -2, -3], r).map((d) => right + d).filter((x) => x >= 1 && x <= NUMBER_MAX);
    const choices = [right, ...near.slice(0, Math.min(3, level + 1) - (level === 1 ? 1 : 0))].sort((a, b) => a - b);
    const options = choices.map((x) => ({ id: `n-${x}`, label: String(x), say: NUMBER_NAMES[x], number: x }));
    return {
      id: `${id}-ex${k + 1}`,
      type: "count",
      prompt: `${item.label}: how many?`,
      say: item.photo ? `${item.say}. How many can you count?` : `${item.say}. How many are there? Tap each one to count.`,
      target: options.find((o) => o.number === right),
      options,
      itemIds: [item.id],
      // A photo already shows all of them; a library picture is drawn once for each.
      extra: { emoji: item.emoji, ...(item.photo ? { photo: item.photo } : {}) },
    };
  });
}

/** BLD-05 Spelling list: build each word from its letters, and blend sounds into a word. */
function spellSteps(lesson, { id, all, level, r, n }) {
  const words = shuffle(all.map((i) => plain(i, lesson.cards)).filter((i) => canSpell(i.label)), r);
  return cycle(words, n || Math.max(5, words.length)).map((target, k) => {
    const letters = [...target.label.trim().toLowerCase()];
    const tile = (ch, i) => ({ id: `${target.id}-${i}`, letter: ch, label: ch, say: ch });
    // Every third activity blends; going round again, a word gets the other kind.
    const blend = (k + Math.floor(k / words.length)) % 3 === 1 && words.length > 1;
    if (blend) {
      const others = shuffle(words.filter((w) => w.id !== target.id), r).slice(0, Math.min(3, level));
      const options = shuffle([target, ...others], r);
      const pictures = options.every((o) => o.photo || o.emoji);
      return {
        id: `${id}-ex${k + 1}`,
        type: "blend",
        prompt: "Tap the sounds. Which word do they make?",
        say: "Tap the sounds. Which word do they make?",
        target,
        options,
        items: letters.map(tile),
        itemIds: [target.id],
        extra: { pictures },
        explain: { event: "lesson.word-done", vars: { word: target.say } },
      };
    }
    const slots = letters.map(tile);
    const spare = shuffle(ALPHABET.filter((ch) => !letters.includes(ch)), r)
      .slice(0, Math.max(0, Math.min(2, level - 1)))
      .map((ch, i) => ({ id: `${target.id}-x${i}`, letter: ch, label: ch, say: ch }));
    return {
      id: `${id}-ex${k + 1}`,
      type: "build-word",
      prompt: "Listen, then spell the word.",
      say: target.say, // just the word, so a recording of it plays
      target,
      items: slots,
      options: shuffle([...slots, ...spare], r),
      itemIds: [target.id],
      extra: { mode: "listen" },
      explain: { event: "lesson.word-done", vars: { word: target.say } },
    };
  });
}

/** BLD-05 Quiz: the grown-up's own questions, in their order; only the answers are shuffled. */
function quizSteps(lesson, { id, all, r }) {
  const items = all.map((i) => plain(i, lesson.cards));
  return cleanQuiz(lesson.options?.quiz, lesson.cards).map((x) => ({
    id: `${id}-${x.id}`,
    type: "listen-tap",
    prompt: x.q,
    say: x.q,
    target: items.find((i) => i.id === x.right),
    options: shuffle(x.answers.map((a) => items.find((i) => i.id === a)), r),
    itemIds: [x.right],
  }));
}

const BUILDERS = { order: orderSteps, count: countSteps, spell: spellSteps, quiz: quizSteps };

/**
 * BLD-17: a name or word is traced one full-size letter at a time, in order, and read out
 * at the end ("A, m, a, n, i ... Amani!").
 */
function spellTrace(step) {
  const name = step.type === "trace" && step.target?.traceText;
  if (!name) return [step];
  const letters = [...name].filter((ch) => GLYPHS[ch] || GLYPHS[ch.toUpperCase()]);
  return letters.map((ch, k) => {
    const glyph = GLYPHS[ch] ? ch : ch.toUpperCase();
    const last = k === letters.length - 1;
    const { explain, ...rest } = step;
    return {
      ...rest,
      id: `${step.id}-${k + 1}`,
      prompt: `${name}: trace ${ch}`,
      say: k === 0 ? `Let's trace ${name}, one letter at a time. Start with ${ch}.` : `Now ${ch}.`,
      extra: { ...step.extra, glyph, strokes: GLYPHS[glyph], letter: { at: k + 1, of: letters.length } },
      ...(last && explain ? { explain } : {}),
    };
  });
}

/** Lessons assigned to a learner, newest first. @param {CustomLesson[]} lessons @param {string} learnerId */
export const lessonsFor = (lessons, learnerId) =>
  lessons
    .filter((l) => !l.deleted && (l.assigned || []).includes(learnerId))
    .slice()
    .reverse();

/**
 * BLD-12: a family's own copy of a built-in unit, as a Lesson Builder draft. Each item becomes a
 * card (its word, library picture and fun fact); built-in illustrations aren't copied, the emoji
 * stands in. The copy is the family's to change; the built-in unit is never touched.
 * @param {{ title: string, band?: string, items: { label: string, emoji?: string, fact?: string }[] }} unit
 * @param {() => string} makeId new card ids (ulid in the app)
 * @returns {{ draft: CustomLesson & { id: null }, left: number }} left: items beyond the card limit
 */
export function remixUnit(unit, makeId) {
  const items = unit.items || [];
  const cards = items.slice(0, CARD_LIMITS.max).map((i) => {
    const c = { id: makeId(), label: clean(i.label, LIMITS.label) };
    if (i.emoji) c.emoji = i.emoji;
    const fact = clean(i.fact, LIMITS.fact);
    if (fact) c.fact = fact;
    return c;
  });
  const suffix = " (my copy)";
  const title = `${clean(unit.title, LIMITS.title - suffix.length)}${suffix}`;
  return {
    draft: {
      id: null,
      title,
      template: "learn",
      cards,
      assigned: [],
      question: "",
      options: BANDS.includes(unit.band) ? { band: unit.band } : {},
    },
    left: Math.max(0, items.length - CARD_LIMITS.max),
  };
}
