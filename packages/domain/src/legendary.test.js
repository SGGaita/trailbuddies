import { buildLegendary, legendaryId, legendaryOpen, nextBand, LEGENDARY_LENGTH } from "./legendary.js";
import { treasuresFor, TREASURE_RULES } from "./scoring.js";
import { rng } from "./random.js";

const unit = {
  id: "farm",
  subject: "animals",
  title: "Farm",
  items: ["cow", "hen", "pig", "goat", "duck"].map((id) => ({ id, label: id, emoji: "🐾" })),
  lessons: [
    { id: "farm-1", title: "One", exercises: [{ type: "listen-tap" }, { type: "name-it" }] },
    { id: "farm-2", title: "Two", exercises: [{ type: "listen-tap" }] },
  ],
};

describe("ADP-07 legendary replay", () => {
  test("opens only once every lesson and the trophy are done", () => {
    expect(legendaryOpen(unit, {})).toBe(false);
    expect(legendaryOpen(unit, { "farm-1": 3, "farm-2": 2 })).toBe(false);
    expect(legendaryOpen(unit, { "farm-1": 3, "farm-2": 2, "farm-trophy": 1 })).toBe(true);
    // A trail unit carries lesson ids instead of lessons.
    const trail = { id: "farm", lessonIds: ["farm-1", "farm-2"] };
    expect(legendaryOpen(trail, { "farm-1": 1, "farm-trophy": 1 })).toBe(false);
    expect(legendaryOpen(trail, { "farm-1": 1, "farm-2": 1, "farm-trophy": 1 })).toBe(true);
  });

  test("the next band up; the top band stays", () => {
    expect(nextBand("seedling")).toBe("sprout");
    expect(nextBand("explorer")).toBe("voyager");
    expect(nextBand("trailblazer")).toBe("trailblazer");
  });

  test("replays the unit at the next band's settings: level 3, more questions", () => {
    const l = buildLegendary(unit, { band: "explorer", r: rng(7) });
    expect(l.kind).toBe("legendary");
    expect(l.id).toBe(legendaryId("farm"));
    expect(l.band).toBe("voyager");
    expect(l.level).toBe(3);
    expect(l.steps).toHaveLength(LEGENDARY_LENGTH);
    expect(new Set(l.steps.map((s) => s.id)).size).toBe(LEGENDARY_LENGTH);
    expect(l.steps.every((s) => s.id.startsWith("farm-legendary-"))).toBe(true);
  });

  test("pays bonus treasures over a trophy", () => {
    const legendary = treasuresFor({ stars: 3, perfect: false, reachedGoal: false, kind: "legendary" });
    const trophy = treasuresFor({ stars: 3, perfect: false, reachedGoal: false, kind: "trophy" });
    expect(legendary).toBe(TREASURE_RULES.legendary);
    expect(legendary).toBeGreaterThan(trophy);
    // An economy from before legendary still pays the default bonus.
    const old = { lesson: 10, perfect: 5, dailyGoal: 10, trophy: 15, game: 5, gameNewTopic: 5 };
    expect(treasuresFor({ stars: 3, perfect: true, reachedGoal: false, kind: "legendary" }, old)).toBe(30);
  });
});
