import { buildExercise, checkClock, clockHint, clockStart, handAngles, hourAt, minuteAt, parseTime, snapMinute, stepClock, timeFor, timeWords, wordsToTime } from "./index.js";
import { rng } from "./random.js";

describe("LES-13 clock setter", () => {
  test("the long hand snaps to 5-minute steps", () => {
    expect(snapMinute(32)).toBe(30);
    expect(snapMinute(33)).toBe(35);
    expect(snapMinute(58)).toBe(0);
    expect(minuteAt(180)).toBe(30);
    expect(minuteAt(-6)).toBe(0);
    expect(minuteAt(91)).toBe(15);
  });

  test("the short hand reads the hour, allowing for the minutes", () => {
    expect(hourAt(90, 0)).toBe(3);
    expect(hourAt(105, 30)).toBe(3); // half past three: between 3 and 4
    expect(hourAt(0, 0)).toBe(12);
    expect(hourAt(359, 0)).toBe(12);
    expect(handAngles({ h: 3, m: 30 })).toEqual({ hour: 105, minute: 180 });
  });

  test("times in words, both ways", () => {
    expect(timeWords({ h: 3, m: 0 })).toBe("three o'clock");
    expect(timeWords({ h: 3, m: 30 })).toBe("half past three");
    expect(timeWords({ h: 3, m: 45 })).toBe("quarter to four");
    expect(timeWords({ h: 12, m: 50 })).toBe("ten to one");
    expect(timeWords({ h: 6, m: 25 })).toBe("twenty-five past six");
    for (let h = 1; h <= 12; h++) for (let m = 0; m < 60; m += 5) expect(wordsToTime(timeWords({ h, m }))).toEqual({ h, m });
    expect(wordsToTime("morning")).toBeNull();
  });

  test("an item's time comes from its time field or its label", () => {
    expect(parseTime("3:30")).toEqual({ h: 3, m: 30 });
    expect(parseTime("13:00")).toBeNull();
    expect(parseTime("3:32")).toBeNull();
    expect(timeFor({ label: "half past six" })).toEqual({ h: 6, m: 30 });
    expect(timeFor({ label: "tea time", time: "4:00" })).toEqual({ h: 4, m: 0 });
    expect(timeFor({ label: "breakfast" })).toBeNull();
  });

  test("buttons step the hands; minutes carry the hour", () => {
    expect(stepClock({ h: 12, m: 55 }, "m", 5)).toEqual({ h: 1, m: 0 });
    expect(stepClock({ h: 1, m: 0 }, "m", -5)).toEqual({ h: 12, m: 55 });
    expect(stepClock({ h: 12, m: 0 }, "h", 1)).toEqual({ h: 1, m: 0 });
    expect(stepClock({ h: 1, m: 0 }, "h", -1)).toEqual({ h: 12, m: 0 });
  });

  test("checking says which hand to look at, and the hint says where both go", () => {
    expect(checkClock({ h: 3, m: 30 }, { h: 3, m: 30 })).toEqual({ ok: true, why: null });
    expect(checkClock({ h: 3, m: 0 }, { h: 3, m: 30 }).why).toBe("minute");
    expect(checkClock({ h: 4, m: 30 }, { h: 3, m: 30 }).why).toBe("hour");
    expect(clockHint({ h: 3, m: 30 }).text).toBe("Long hand on 6, short hand between 3 and 4.");
    expect(clockHint({ h: 6, m: 0 }).text).toBe("Long hand on 12, short hand on 6.");
    expect(clockStart({ h: 12, m: 0 })).toEqual({ h: 6, m: 0 });
  });

  test("a clock step picks an item with a time, or falls back", () => {
    const items = [
      { id: "t3", label: "three o'clock" },
      { id: "h6", label: "half past six" },
    ];
    const ctx = { id: "s1", next: () => items[1], pool: items, all: items, level: 2, band: "sprout", r: rng(1) };
    const step = buildExercise({ type: "clock" }, ctx);
    expect(step).toMatchObject({ type: "clock", prompt: "Show half past six!", itemIds: ["h6"], extra: { time: { h: 6, m: 30 }, start: { h: 12, m: 0 } } });
    expect(step.say).toContain("Done");
    const meals = [{ id: "b", label: "breakfast" }];
    expect(buildExercise({ type: "clock" }, { ...ctx, next: () => meals[0], pool: meals, all: meals }).type).toBe("listen-tap");
  });
});
