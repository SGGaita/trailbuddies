import { validate, unitChecks, matchesCatalogue, unapprovedAssets, KINDS } from "./index.js";

const item = (id, extra = {}) => ({ id, label: id, ...extra });
const unit = (over = {}) => ({
  schema: "unit/1",
  id: "test-unit",
  subject: "numbers",
  title: "Test unit",
  band: "seedling",
  status: "ready",
  items: [item("one", { number: 1 }), item("two", { number: 2 }), item("three", { number: 3 })],
  lessons: [
    {
      id: "test-unit-1",
      title: "One and two",
      focus: ["one", "two"],
      exercises: [{ type: "listen-tap" }, { type: "count" }, { type: "match" }],
    },
    {
      id: "test-unit-2",
      title: "Three",
      focus: ["three"],
      review: ["one"],
      exercises: [{ type: "listen-tap", choices: 3 }, { type: "count" }, { type: "compare" }],
    },
  ],
  checkpoint: { review: 4, game: "jigsaw" },
  ...over,
});

test("knows every kind", () => {
  expect(KINDS).toEqual(
    expect.arrayContaining(["unit", "catalogue", "badge", "buddy-script", "assets", "item"]),
  );
});

test("a well-formed unit is valid", () => {
  expect(validate("unit", unit())).toEqual({ valid: true, errors: [] });
});

test("schema errors are readable", () => {
  const r = validate("unit", unit({ band: "toddler" }));
  expect(r.valid).toBe(false);
  expect(r.errors.join(" ")).toMatch(/band/);
});

test("lesson focus items must exist and every item must be taught", () => {
  const u = unit();
  u.lessons[1].focus = ["four"];
  const errs = unitChecks(u);
  expect(errs).toContain('lesson "test-unit-2": focus item "four" is not in items');
  expect(errs.some((e) => e.includes("never introduced"))).toBe(true);
});

test("review items must already have been introduced", () => {
  const u = unit();
  u.lessons[0].review = ["three"];
  expect(unitChecks(u)).toContain(`lesson "test-unit-1": review item "three" hasn't been introduced yet`);
});

test("lesson ids must be prefixed and unique; choices can't exceed items", () => {
  const u = unit();
  u.lessons[1].id = "test-unit-1";
  u.lessons[1].exercises[0].choices = 6;
  const errs = unitChecks(u);
  expect(errs).toContain('lesson id "test-unit-1" is used twice');
  expect(errs.some((e) => e.includes("6 choices"))).toBe(true);
});

test("unit must match its catalogue entry", () => {
  const cat = {
    schema: "catalogue/1",
    subjects: [
      {
        id: "numbers",
        name: "Numbers",
        place: "Numbers Mountain",
        island: "numbers",
        units: [{ id: "test-unit", title: "Test unit", band: "seedling", status: "ready", lessons: 3 }],
      },
    ],
  };
  expect(validate("catalogue", cat).valid).toBe(true);
  expect(matchesCatalogue(unit(), cat)).toEqual(['unit "test-unit": 2 lessons but catalogue says 3']);
});

test("badge rules: combos nest, unknown types fail", () => {
  const good = {
    id: "garden-helper",
    name: "Garden Helper",
    how: "Help in the garden",
    rule: { type: "combo", op: "and", all: [{ type: "manual" }, { type: "count", metric: "stars", n: 50 }] },
  };
  expect(validate("badge", good).valid).toBe(true);
  expect(validate("badge", { ...good, rule: { type: "magic" } }).valid).toBe(false);
});

test("buddy script event names and asset review gate", () => {
  expect(
    validate("buddy-script", {
      schema: "buddy-script/1",
      buddy: "all",
      lang: "en",
      events: { "greet.first": ["Hi!"] },
    }).valid,
  ).toBe(true);
  expect(
    validate("buddy-script", {
      schema: "buddy-script/1",
      buddy: "all",
      lang: "en",
      events: { "Greet!": ["Hi"] },
    }).valid,
  ).toBe(false);
  const m = {
    schema: "assets/1",
    assets: [
      {
        id: "cow",
        kind: "image",
        path: "img/cow.webp",
        source: "ai-assisted",
        license: "own",
        review_status: "draft",
      },
    ],
  };
  expect(validate("assets", m).valid).toBe(true);
  expect(unapprovedAssets(m)).toEqual(['asset "cow" is draft']);
});

describe("unit variants (CNT-06)", () => {
  const variant = (lessonId = "test-unit-1") => ({
    items: [item("a"), item("b"), item("c")],
    lessons: [{ id: lessonId, title: "V", focus: ["a", "b", "c"], exercises: [{ type: "listen-tap" }, { type: "name-it" }, { type: "listen-tap" }] }],
  });

  test("a variant keyed by a seasons set is valid", () => {
    const u = unit();
    // Same lesson ids as the base, items its own.
    const r = validate("unit", { ...u, variants: { "east-africa": { items: variant().items, lessons: u.lessons.map((l, i) => ({ ...l, focus: i === 0 ? ["a", "b", "c"] : [], review: i === 0 ? undefined : ["a"] })) } } });
    expect(r.errors.filter((e) => e.startsWith("variant"))).toEqual([]);
  });

  test("an unknown set or changed lesson ids are refused", () => {
    expect(validate("unit", { ...unit(), variants: { mars: variant() } }).valid).toBe(false);
    const errs = unitChecks({ ...unit(), variants: { "west-africa": variant("test-unit-9") } });
    expect(errs.join(" ")).toMatch(/variant "west-africa": .*lesson ids must match/);
  });
});

test("an opposite points at another item, and back (CNT-10)", () => {
  const u = unit();
  u.items[0].opposite = "two";
  u.items[1].opposite = "one";
  expect(unitChecks(u)).toEqual([]);
  u.items[1].opposite = "three";
  expect(unitChecks(u).join(" ")).toMatch(/"one": its opposite "two" points at "three" instead/);
  u.items[2].opposite = "nine";
  expect(unitChecks(u).join(" ")).toMatch(/"three": its opposite "nine" is not another item/);
});

test("word building points at words in the unit and spells out (CNT-12)", () => {
  const u = unit();
  u.items[1] = { ...u.items[1], build: { from: u.items[0].id, add: "s" } };
  expect(unitChecks(u).join(" ")).toMatch(/doesn't make/);
  u.items[1] = { ...u.items[1], label: `${u.items[0].label}s` };
  expect(unitChecks(u).filter((e) => /build|make/.test(e))).toEqual([]);
  u.items[2] = { ...u.items[2], build: { join: [u.items[0].id, "nope"] } };
  expect(unitChecks(u).join(" ")).toMatch(/join points at a word that isn't in this unit/);
});
