import { buildLesson, buildTrophy } from "./index.js";
import { rng } from "./random.js";
import { getUnit, getSubjects } from "../../content/src/index.js";

// "Which one is different?" is never a choice between two (Steve, 29 Nov 2026).
const choices = (step) => (step.extra.mode === "category" ? step.options.length : step.extra.groups.length);

test("every odd-one-out step in the content offers at least three", () => {
  const units = getSubjects()
    .flatMap((s) => s.units)
    .map((u) => getUnit(u.id))
    .filter(Boolean);
  let seen = 0;
  for (const unit of units)
    for (let level = 1; level <= 4; level++)
      for (let seed = 1; seed <= 12; seed++) {
        const o = { level, band: "sprout", r: rng(seed * 7 + level) };
        const lessons = unit.lessons.map((_, i) => buildLesson(unit, i, o));
        for (const step of [...lessons.flatMap((l) => l.steps), ...buildTrophy(unit, o).steps])
          if (step.type === "odd-one-out") {
            seen++;
            expect(choices(step)).toBeGreaterThanOrEqual(3);
            const sameAsOdd = step.extra.mode === "category" ? step.options.filter((x) => x.id === step.extra.answer).length : 1;
            expect(sameAsOdd).toBe(1);
          }
      }
  expect(seen).toBeGreaterThan(50);
});

test("a group with one member can't make the pair: the step falls back to a tap", () => {
  const unit = {
    id: "u",
    groups: [
      { id: "land", label: "Land" },
      { id: "sea", label: "Sea" },
    ],
    items: [
      { id: "dog", label: "dog", tags: ["land"] },
      { id: "fish", label: "fish", tags: ["sea"] },
    ],
    lessons: [{ id: "u-1", title: "x", focus: ["dog", "fish"], exercises: [{ type: "odd-one-out" }, { type: "odd-one-out" }, { type: "odd-one-out" }] }],
  };
  const l = buildLesson(unit, 0, { level: 2, band: "sprout", r: rng(1) });
  expect(l.steps.filter((s) => s.type === "odd-one-out")).toHaveLength(0);
});
