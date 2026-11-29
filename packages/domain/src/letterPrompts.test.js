import { buildExercise } from "./index.js";
import { rng } from "./random.js";

// A letter shown by its key picture (🐈 for C) asks for the picture that starts with it,
// not "Tap C!" over a cat and a duck.
describe("letter questions with key pictures", () => {
  const c = { id: "c", label: "C", letter: "c", emoji: "🐈", say: "c, like in cat", tags: ["letter"] };
  const d = { id: "d", label: "D", letter: "d", emoji: "🦆", say: "d", tags: ["letter"] };
  const e = { id: "e", label: "E", letter: "e", emoji: "🥚", say: "ee", tags: ["letter"] };
  const ctx = { id: "s1", next: () => c, pool: [c, d, e], all: [c, d, e], level: 2, band: "sprout", r: rng(2) };

  test("listen and tap: the picture that starts with the letter (the spoken hint doesn't give it away)", () => {
    const step = buildExercise({ type: "listen-tap" }, ctx);
    expect(step.prompt).toBe("Tap the picture that starts with the letter C!");
    expect(step.say).toBe("Tap the picture that starts with the letter c!");
  });

  test("name it: which letter the picture starts with", () => {
    const step = buildExercise({ type: "name-it" }, ctx);
    expect(step.prompt).toBe("Which letter does this picture start with?");
  });

  test("match: pictures to the letters they start with", () => {
    expect(buildExercise({ type: "match" }, ctx).prompt).toBe("Match each picture to the letter it starts with.");
  });

  test("letters without pictures and other items keep their questions", () => {
    const plain = { ...c, emoji: undefined };
    expect(buildExercise({ type: "listen-tap" }, { ...ctx, next: () => plain, pool: [plain, d], all: [plain, d] }).prompt).toBe("Tap C!");
    const dog = { id: "dog", label: "dog", emoji: "🐕" };
    const cow = { id: "cow", label: "cow", emoji: "🐄" };
    const animals = { ...ctx, next: () => dog, pool: [dog, cow], all: [dog, cow] };
    expect(buildExercise({ type: "listen-tap" }, animals).prompt).toBe("Tap dog!");
    expect(buildExercise({ type: "name-it" }, animals).prompt).toBe("What is this?");
  });
});
