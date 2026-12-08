import { badgeStats, isSecret, newBadges } from "./badges.js";
import builtIn from "../../content/src/badges/built-in.json" with { type: "json" };

const day = (d, h = 10) => new Date(2026, 11, d, h).getTime();
const base = (results, games = []) => ({
  badges: [],
  results,
  progress: {},
  answers: [],
  games,
  byDay: {},
  mastery: {},
  stars: 0,
  now: new Date(2026, 11, 9),
});
const lesson = (lessonId, subjectId, at) => ({ kind: "lesson", lessonId, subjectId, stars: 2, hints: 0, at });

describe("BDG-05 secret badges", () => {
  test("the same lesson three times is a replayed lesson", () => {
    const two = base([lesson("a", "numbers", day(1)), lesson("a", "numbers", day(2))]);
    expect(badgeStats(two)["replayed-lessons"]).toBe(0);
    const three = base([...two.results, lesson("a", "numbers", day(3)), lesson("b", "numbers", day(3))]);
    expect(badgeStats(three)["replayed-lessons"]).toBe(1);
  });

  test("subjects in one day counts the busiest day only", () => {
    const s = base([
      lesson("a", "numbers", day(1, 9)),
      lesson("b", "letters", day(1, 16)),
      lesson("c", "colours", day(2)),
      lesson("d", "shapes", day(3)),
    ]);
    expect(badgeStats(s)["subjects-in-a-day"]).toBe(2);
    expect(badgeStats(base([]))["subjects-in-a-day"]).toBe(0);
    s.results.push(lesson("e", "colours", day(1, 18)));
    expect(badgeStats(s)["subjects-in-a-day"]).toBe(3);
  });

  test("the built-in secret badges are hidden and can be earned by playing", () => {
    const secret = builtIn.filter(isSecret).map((b) => b.id);
    expect(secret).toEqual(["practice-pal", "busy-bee", "elephant-memory"]);
    const s = base(
      [lesson("a", "numbers", day(1)), lesson("a", "numbers", day(1)), lesson("a", "letters", day(1)), lesson("b", "colours", day(1))],
      Array.from({ length: 5 }, () => ({ game: "memory" })),
    );
    s.results[2].subjectId = "numbers";
    s.results.push(lesson("c", "letters", day(1)));
    const got = newBadges(builtIn, s).map((b) => b.id);
    expect(got).toEqual(expect.arrayContaining(secret));
    expect(isSecret({ category: "learning" })).toBe(false);
  });
});
