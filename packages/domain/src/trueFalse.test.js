import { buildExercise } from "./index.js";
import { rng } from "./random.js";

describe("LES-14 true or false", () => {
  const bat = {
    id: "bat",
    label: "bat",
    claims: [{ text: "A bat is a bird!", truth: false, why: "Bats are mammals." }],
  };
  const ctx = { id: "s1", next: () => bat, pool: [bat], all: [bat], level: 2, band: "explorer", r: rng(1) };

  test("the buddy makes a claim, asks if it's true, and explains after", () => {
    const step = buildExercise({ type: "true-false" }, ctx);
    expect(step).toMatchObject({ type: "true-false", prompt: "Is that true?", itemIds: ["bat"], extra: { claim: "A bat is a bird!", truth: false } });
    expect(step.say).toBe("A bat is a bird! Is that true?");
    expect(step.explain).toEqual({ event: "lesson.explain-false", vars: { why: "Bats are mammals." } });
  });

  test("a true claim explains as true; units without claims fall back", () => {
    const owl = { id: "owl", label: "owl", claims: [{ text: "An owl can fly!", truth: true, why: "Owls have wings." }] };
    const step = buildExercise({ type: "true-false" }, { ...ctx, next: () => owl, pool: [owl], all: [owl] });
    expect(step.explain.event).toBe("lesson.explain-true");
    const cow = { id: "cow", label: "cow" };
    expect(buildExercise({ type: "true-false" }, { ...ctx, next: () => cow, pool: [cow], all: [cow] }).type).toBe("listen-tap");
  });
});
