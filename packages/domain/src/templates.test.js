import { buildCustomLesson, canSpell, cleanQuiz, moveCard, normaliseLesson, rng, sharePackage, templateProblem, wordsToCards } from "./index.js";

// BLD-05: Put in order, Count, Spelling list and Quiz.
let n = 0;
const makeId = () => `c${++n}`;
const WORDS = ["cat", "ship", "frog", "tree", "milk", "jump", "sun", "nest", "hand", "duck"];
const plan = (l, level = 2, seed = 1) => buildCustomLesson(normaliseLesson({ id: "L1", title: "T", assigned: [], ...l }), { level, band: "explorer", r: rng(seed) });
const cards = ["Wake up", "Wash", "Eat", "Go to school", "Sleep"].map((label, i) => ({ id: `k${i}`, label, emoji: "⏰", number: i + 1 }));

test("scenario 1: ten typed words become build-a-word and blend exercises, one for every word", () => {
  const { cards: typed, left } = wordsToCards(`${WORDS.join("\n")}\ncat, CAT`, makeId);
  expect([typed.length, left]).toEqual([10, 0]);
  expect(templateProblem(typed, "spell")).toBeNull();
  for (const level of [1, 2, 3]) {
    const { steps } = plan({ template: "spell", cards: typed }, level, level);
    expect(new Set(steps.map((s) => s.type))).toEqual(new Set(["build-word", "blend"]));
    expect(new Set(steps.flatMap((s) => s.itemIds)).size).toBe(10);
    for (const s of steps) {
      expect(s.items.map((x) => x.letter).join("")).toBe(s.target.label);
      expect(s.target.emoji).toBe("");
      // The word alone is said, so its recording plays.
      if (s.type === "build-word") expect(s.say).toBe(s.target.label);
      else expect(s.options.map((o) => o.id)).toContain(s.target.id);
    }
  }
});

test("a list fits the card limit, skips words it has, and only takes words that can be spelled", () => {
  const many = wordsToCards(Array.from({ length: 15 }, (_, i) => `word${"abcdefghijklmno"[i]}`).join(","), makeId, [{ label: "worda" }]);
  expect([many.cards.length, many.left]).toEqual([11, 3]);
  expect(["cat", "Amani"].every(canSpell)).toBe(true);
  expect(["ng'ombe", "two words", "a", "hippopotamus", "x2"].some(canSpell)).toBe(false);
  expect(templateProblem([...cards], "spell")).toEqual({ need: "spell-each", n: 2 });
});

test("scenario 2: a quiz asks the grown-up's questions in their order, with their answers", () => {
  const quiz = [
    { id: "q1", q: " What do we do  first? ", answers: ["k4", "k0", "k2"], right: "k0" },
    { id: "q2", q: "When do we eat?", answers: ["k2", "k3"], right: "k2" },
  ];
  expect(templateProblem(cards, "quiz")).toEqual({ need: "questions", n: 1 });
  expect(templateProblem(cards, "quiz", [...quiz, { id: "q3", q: "", answers: [], right: "" }])).toEqual({ need: "question-each", n: 1 });
  expect(templateProblem(cards, "quiz", quiz)).toBeNull();
  const { steps } = plan({ template: "quiz", cards, options: { quiz } });
  expect(steps.map((s) => s.prompt)).toEqual(["What do we do first?", "When do we eat?"]);
  expect(steps[0].options.map((o) => o.id).sort()).toEqual(["k0", "k2", "k4"]);
  expect(steps.map((s) => s.target.id)).toEqual(["k0", "k2"]);
});

test("a question whose answer card was removed is left out, and other templates keep no questions", () => {
  const quiz = [{ id: "q1", q: "Who?", answers: ["k0", "k1"], right: "k1" }];
  expect(cleanQuiz(quiz, [{ id: "k0" }, { id: "k2" }])).toEqual([]);
  expect(normaliseLesson({ id: "L", title: "T", template: "learn", cards, assigned: [], options: { quiz } }).options).toEqual({});
});

test("put in order always follows the cards' order and never starts solved", () => {
  for (let seed = 1; seed < 40; seed++) {
    const { steps } = plan({ template: "order", cards }, (seed % 3) + 1, seed);
    expect(steps[0].items.map((i) => i.id)).toEqual(cards.map((c) => c.id));
    for (const s of steps.slice(1)) {
      const ids = s.items.map((i) => i.id);
      expect(ids).toEqual([...ids].sort());
      expect(s.options.map((o) => o.id)).not.toEqual(ids);
    }
  }
  expect(moveCard(cards, 1, -1).map((c) => c.id).slice(0, 2)).toEqual(["k1", "k0"]);
  expect(moveCard(cards, 0, -1)).toBe(cards);
});

test("count asks how many are in each picture, with near numbers to choose from", () => {
  expect(templateProblem([...cards, { id: "x", label: "Ball" }, { id: "y", label: "Zero", number: 0 }], "count")).toEqual({ need: "number-each", n: 2 });
  for (let seed = 1; seed < 20; seed++)
    for (const s of plan({ template: "count", cards }, (seed % 3) + 1, seed).steps) {
      const right = cards.find((c) => c.id === s.itemIds[0]).number;
      expect(s.target.number).toBe(right);
      expect(s.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(s.options.map((o) => o.id)).size).toBe(s.options.length);
      expect(s.options.every((o) => o.number >= 1)).toBe(true);
    }
});

test("the grown-up's number of activities is kept", () => {
  for (const template of ["count", "spell"]) expect(plan({ template, cards: template === "spell" ? wordsToCards(WORDS.join(","), makeId).cards : cards, options: { activities: 3 } }).steps).toHaveLength(3);
});

test("quiz questions travel with a shared lesson", () => {
  const quiz = [{ id: "q1", q: "Who?", answers: ["k0", "k1"], right: "k1" }];
  expect(sharePackage({ kind: "lesson", lessons: [{ title: "T", template: "quiz", cards, options: { quiz } }] }).lessons[0].options.quiz).toEqual(quiz);
});
