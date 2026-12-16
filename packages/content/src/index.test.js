import { jest } from "@jest/globals";
import { ALL_UNITS } from "./units/all.js";
import { readdirSync, readFileSync } from "node:fs";
import {
  playableUnits,
  SHOW_DRAFTS,
  getSubjects,
  getSubject,
  getUnit,
  getReadyUnits,
  setVariant,
  lessonIds,
  buddyLine,
  buddyScripts,
  buddySays,
  linesFor,
  catalogue,
  searchLibrary,
  libraryPictures,
} from "./index.js";

test("catalogue lists the sixteen learning destinations (CNT-05)", () => {
  expect(getSubjects().map((s) => s.id)).toEqual([
    "numbers", "language", "animals", "colours", "shapes", "time", "space", "feelings", "weather",
    "plants", "opposites", "transport", "sports", "body", "positions", "directions",
  ]);
  // Every unit in the catalogue has its content file.
  expect(catalogue.subjects.flatMap((s) => s.units)).toHaveLength(ALL_UNITS.length);
});

test("ready units always play; drafts only outside production", () => {
  expect(getUnit("counting-1-5").items).toHaveLength(5);
  expect(getUnit("counting-6-10").items.map((i) => i.number)).toEqual([6, 7, 8, 9, 10]);
  expect(playableUnits("numbers", { drafts: false }).map((u) => u.id)).toEqual([
    "counting-1-5",
    "counting-6-10",
    "number-shapes-0-10",
    "more-less-same",
    "numbers-11-20",
  ]);
  expect(playableUnits("animals", { drafts: false }).map((u) => u.id)).toEqual(["where-animals-live"]);
  expect(playableUnits("colours", { drafts: false }).map((u) => u.id)).toEqual([
    "red-yellow-blue",
    "more-colours",
    "colours-of-things",
    "same-different-colour",
    "mixing-colours",
  ]);
  // Tests run as development: drafts play, in catalogue order (CNT-04).
  expect(SHOW_DRAFTS).toBe(true);
  expect(getUnit("farm-animals").status).toBe("draft");
  expect(getReadyUnits("numbers").map((u) => u.id)).toEqual([
    "counting-1-5",
    "counting-6-10",
    "number-shapes-0-10",
    "more-less-same",
    "trace-my-numbers", // LES-20, a draft
    "numbers-11-20",
    "number-bonds-10", // CNT-05 Explorer, a draft
  ]);
  expect(getSubjects().flatMap((s) => getReadyUnits(s.id))).toHaveLength(ALL_UNITS.length);
});

test("lesson ids come from content or the catalogue count", () => {
  const numbers = getSubject("numbers");
  expect(lessonIds(numbers.units[0])[0]).toBe("counting-1-5-1");
  expect(lessonIds(numbers.units[1])).toHaveLength(6);
});

test("buddy lines fill placeholders", () => {
  expect(buddyLine("badge.earned", { badge: "Counter" }, 0)).toBe("Hooray! You earned the Counter badge!");
  expect(buddyLine("nope")).toBe("Well done!"); // unknown events use the fallback
});

describe("buddy script table", () => {
  test("a buddy's own lines come first, then shared lines", () => {
    expect(linesFor("lesson.correct", { buddy: "zip" })[0]).toMatch(/Beep/);
    expect(linesFor("lesson.done", { buddy: "zip" })).toEqual(linesFor("lesson.done"));
  });
  test("an event with no line falls back and warns in development", () => {
    const spy = jest.spyOn(console, "warn").mockImplementation(() => {});
    expect(linesFor("no.such-event", { buddy: "tumi" })).toEqual(linesFor("fallback"));
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("no.such-event"));
    spy.mockRestore();
  });
  test("variety: never the same line twice in a row", () => {
    let last = null;
    for (let i = 0; i < 40; i++) {
      const line = buddySays("lesson.correct", { buddy: "jumbo", last });
      expect(line).not.toBe(last);
      last = line;
    }
  });
  test("a buddy's own greeting", () => {
    expect(buddyLine("greet.again", { name: "Amani" }, 0, "kiki")).toBe("Hello! Ready for a calm adventure?");
  });
  test("no buddy line says the child's name (recorded voices can't know it)", () => {
    const dir = new URL("./buddy/", import.meta.url);
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
      expect([f, readFileSync(new URL(f, dir), "utf8").includes("{name}")]).toEqual([f, false]);
    }
  });
});

test("the picture library is searchable by name and tag (BLD-02)", () => {
  const all = libraryPictures();
  expect(all.length).toBeGreaterThanOrEqual(140);
  expect(new Set(all.map((p) => p.emoji)).size).toBe(all.length);
  expect(searchLibrary("giraffe")[0]).toMatchObject({ emoji: "🦒", name: "giraffe" });
  const farm = searchLibrary("farm");
  expect(farm.map((p) => p.name)).toEqual(expect.arrayContaining(["cow", "goat", "tractor"]));
  expect(searchLibrary("")).toHaveLength(all.length);
  expect(searchLibrary("zzzz")).toEqual([]);
});

describe("My seasons follows the family's country (CNT-06)", () => {
  const names = (u) => u.items.filter((i) => i.tags?.includes("season")).map((i) => i.label);
  afterEach(() => setVariant({ seasons: "four-seasons" }));

  test("Kenya: long rains, short rains and the dry seasons", () => {
    setVariant({ seasons: "east-africa" });
    const u = getUnit("my-seasons");
    expect(names(u)).toEqual(["long rains", "cool dry season", "short rains", "hot dry season"]);
    expect(u.variant).toBe("east-africa");
    expect(getUnit("my-seasons")).toBe(u);
  });

  test("the UK and anywhere else: spring, summer, autumn and winter", () => {
    setVariant({ seasons: "four-seasons" });
    expect(names(getUnit("my-seasons"))).toEqual(["spring", "summer", "autumn", "winter"]);
  });

  test("Nigeria has the harmattan; South Africa has Christmas in summer", () => {
    setVariant({ seasons: "west-africa" });
    expect(names(getUnit("my-seasons"))).toEqual(["rainy season", "dry season", "harmattan"]);
    setVariant({ seasons: "southern-africa" });
    expect(getUnit("my-seasons").items[0].fact).toMatch(/Christmas/);
  });

  test("every version keeps the same lesson ids, so progress carries over", () => {
    const base = getUnit("my-seasons").lessons.map((l) => l.id);
    for (const seasons of ["east-africa", "west-africa", "southern-africa"]) {
      setVariant({ seasons });
      expect(getUnit("my-seasons").lessons.map((l) => l.id)).toEqual(base);
      expect(getReadyUnits("weather").find((u) => u.id === "my-seasons").variant).toBe(seasons);
    }
  });

  test("units without variants are unchanged", () => {
    setVariant({ seasons: "east-africa" });
    expect(getUnit("watch-the-weather").variant).toBeUndefined();
  });
});

test("BUD-10: older learners hear the coach tone, from every buddy, and the rest stays", () => {
  expect(buddyLine("lesson.correct", {}, 0, "zip:coach")).toBe("Correct.");
  expect(buddyLine("lesson.correct", {}, 0, "zip")).toBe("Beep beep! Correct!");
  expect(buddyLine("badge.earned", { badge: "Counter" }, 0, "kiki:coach")).toBe("Badge earned: Counter.");
  // Events the coach has no line for fall back to the buddy's own, then the shared ones.
  expect(linesFor("buddy.intro", { buddy: "zip:coach" })[0]).toMatch(/Zip the robot/);
  // No coach line repeats a child's name or talks down.
  for (const lines of Object.values(buddyScripts().coach.events))
    for (const l of lines) expect(l).not.toMatch(/\{name\}|friend|Hooray|Wow/);
});

test("ONB-08: adults hear the study-partner tone, falling back to the coach and the buddy", () => {
  expect(buddyLine("lesson.correct", {}, 0, "zip:partner")).toBe("That's it.");
  expect(buddyLine("badge.earned", { badge: "Counter" }, 0, "kiki:partner")).toBe("You earned a badge: Counter.");
  expect(linesFor("buddy.intro", { buddy: "zip:partner" })[0]).toMatch(/Zip the robot/);
  for (const lines of Object.values(buddyScripts().partner.events))
    for (const line of lines) expect(line).not.toMatch(/\{name\}|little|yay|super ?star/i);
});
