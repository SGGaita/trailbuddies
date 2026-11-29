import { canPlay, crossNeeds, layoutTrail, unitOpen } from "./index.js";

describe("MAP-04 cross-subject signposts", () => {
  const counting = { id: "counting", subject: "numbers", title: "Counting by 5s", lessonIds: ["c1", "c2"] };
  const clocks = { id: "clocks", subject: "time", title: "Clocks", lessonIds: ["k1"] };
  const reading = { id: "reading", subject: "time", title: "Reading the clock", requires: ["clocks", "counting"], lessonIds: ["r1", "r2"] };
  const all = { counting, clocks, reading };
  const find = (id) => all[id] || null;

  test("a unit needs the other trail's unit until all its lessons are done", () => {
    expect(crossNeeds(reading, find, {})).toEqual([{ unitId: "counting", subjectId: "numbers", title: "Counting by 5s" }]);
    expect(crossNeeds(reading, find, { c1: 2 })).toHaveLength(1);
    expect(crossNeeds(reading, find, { c1: 2, c2: 1 })).toEqual([]);
  });

  test("same-trail requires, hidden or missing units, and started units don't lock", () => {
    expect(crossNeeds({ ...reading, requires: ["clocks"] }, find, {})).toEqual([]);
    expect(crossNeeds(reading, (id) => (id === "counting" ? null : find(id)), {})).toEqual([]);
    expect(crossNeeds(reading, find, { r1: 1 })).toEqual([]);
    expect(crossNeeds({ ...reading, requires: undefined }, find, {})).toEqual([]);
  });

  test("a unit with needs is locked on the trail and its banner carries the signpost", () => {
    const needs = crossNeeds(reading, find, {});
    const units = [
      { ...clocks, status: "ready" },
      { ...reading, status: "ready", needs },
    ];
    const progress = { k1: 2, "clocks-trophy": 2 };
    expect(unitOpen(units, 1, progress)).toBe(false);
    expect(canPlay(units, "reading", 1, progress)).toBe(false);
    const banner = layoutTrail(units, progress).nodes.find((n) => n.id === "reading-banner");
    expect(banner).toMatchObject({ state: "locked", needs: [{ unitId: "counting", subjectId: "numbers" }] });
    units[1].needs = [];
    expect(unitOpen(units, 1, progress)).toBe(true);
  });
});
