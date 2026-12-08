import { customId } from "./custom.js";
import {
  checkpointCards,
  normaliseTrail,
  onTrails,
  trailOpen,
  trailProblems,
  trailState,
  trailsFor,
  trailUnit,
  trailUnitId,
} from "./trails.js";

const card = (id) => ({ id, label: id, emoji: "⭐" });
const lessons = [
  { id: "a", title: "Beach", cards: [card("sand"), card("sea")] },
  { id: "b", title: "Boat", cards: [card("sea"), card("sail")] },
  { id: "c", title: "Fish", cards: [card("fish")] },
];
const trip = normaliseTrail({ id: "t1", title: "  Our trip   to the coast ", lessons: ["a", "b", "c", "a"], assigned: ["zawadi"] });

describe("BLD-11 custom trails", () => {
  test("normalising trims the name, keeps lessons once and defaults the checkpoint", () => {
    expect(trip.title).toBe("Our trip to the coast");
    expect(trip.lessons).toEqual(["a", "b", "c"]);
    expect(trip.checkpoint).toBe("jigsaw");
    expect(normaliseTrail({ lessons: "abcdefgh".split(""), checkpoint: "maze" })).toMatchObject({ checkpoint: "jigsaw", lessons: "abcdef".split("") });
  });

  test("a trail needs a name, two lessons, a child and three cards for its checkpoint", () => {
    expect(trailProblems(trip, lessons)).toEqual([]);
    expect(trailProblems(normaliseTrail({ lessons: ["a", "zz"] }), lessons)).toEqual([
      "trail.needTitle",
      "trail.needLessons",
      "trail.needWho",
      "trail.needCards",
    ]);
    const short = normaliseTrail({ ...trip, lessons: ["c", "c2"] });
    expect(trailProblems(short, [...lessons, { id: "c2", cards: [card("fish")] }])).toEqual(["trail.needCards"]);
    expect(trailProblems({ ...short, checkpoint: "none" }, [...lessons, { id: "c2", cards: [card("fish")] }])).toEqual([]);
  });

  test("the checkpoint plays every card once, under the trail's own id", () => {
    expect(checkpointCards(trip, lessons).map((c) => c.id)).toEqual(["sand", "sea", "sail", "fish"]);
    const unit = trailUnit(trip, lessons);
    expect(unit.id).toBe(trailUnitId("t1"));
    expect(unit.title).toBe("Our trip to the coast");
    expect(unit.items).toHaveLength(4);
  });

  test("lessons unlock in order, then the checkpoint, then the trophy", () => {
    const at = (progress, games = []) => trailState(trip, lessons, progress, games).stops.map((s) => `${s.kind}:${s.state}`);
    expect(at({})).toEqual(["lesson:next", "lesson:locked", "lesson:locked", "checkpoint:locked", "trophy:locked"]);
    expect(at({ [customId("a")]: 2 })).toEqual(["lesson:done", "lesson:next", "lesson:locked", "checkpoint:locked", "trophy:locked"]);
    const all = { [customId("a")]: 2, [customId("b")]: 1, [customId("c")]: 3 };
    expect(at(all)).toEqual(["lesson:done", "lesson:done", "lesson:done", "checkpoint:next", "trophy:locked"]);
    const st = trailState(trip, lessons, all, [{ game: "jigsaw", unitId: "trail-t1" }]);
    expect(st.finished).toBe(true);
    expect(st.stops.at(-1).state).toBe("done");
    expect(trailState({ ...trip, checkpoint: "none" }, lessons, all, []).finished).toBe(true);
  });

  test("a deleted lesson drops out; a trail needs two left to show", () => {
    const left = lessons.filter((l) => l.id !== "b");
    expect(trailState(trip, left, {}, []).total).toBe(2);
    expect(trailsFor([trip], left, "zawadi")).toHaveLength(1);
    expect(trailsFor([trip], [lessons[0]], "zawadi")).toHaveLength(0);
    expect(trailsFor([trip], lessons, "leo")).toHaveLength(0);
  });

  test("trail lessons are played in order; others are always open", () => {
    const z = { id: "zawadi", progress: {}, games: [] };
    expect(onTrails([trip], lessons, "zawadi")).toEqual(new Set(["a", "b", "c"]));
    expect(trailOpen([trip], lessons, z, "lesson", "a")).toBe(true);
    expect(trailOpen([trip], lessons, z, "lesson", "b")).toBe(false);
    expect(trailOpen([trip], lessons, z, "lesson", "other")).toBe(true);
    expect(trailOpen([trip], lessons, z, "checkpoint", "t1")).toBe(false);
    const done = { ...z, progress: { [customId("a")]: 1, [customId("b")]: 1, [customId("c")]: 1 } };
    expect(trailOpen([trip], lessons, done, "checkpoint", "t1")).toBe(true);
    expect(trailOpen([trip], lessons, { ...z, id: "leo" }, "lesson", "b")).toBe(true);
  });
});
