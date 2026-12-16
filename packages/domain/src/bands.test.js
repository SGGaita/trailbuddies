import { bandChoices, bandFor, setBand } from "./bands.js";

describe("ADP-06 band per subject", () => {
  const leo = { bands: { planets: "voyager" } };

  test("a subject placed higher uses that band", () => {
    expect(bandFor(leo, "planets", "explorer")).toBe("voyager");
  });

  test("every other subject still starts at the age band", () => {
    expect(bandFor(leo, "time", "explorer")).toBe("explorer");
    expect(bandFor({}, "planets", "explorer")).toBe("explorer");
    expect(bandFor(undefined, "planets", "sprout")).toBe("sprout");
  });

  test("an unknown band falls back to the age band", () => {
    expect(bandFor({ bands: { planets: "wizard" } }, "planets", "explorer")).toBe("explorer");
  });

  test("choices run from one below the age band to the top", () => {
    expect(bandChoices("explorer")).toEqual(["sprout", "explorer", "voyager", "trailblazer"]);
    expect(bandChoices("seedling")).toEqual(["seedling", "sprout", "explorer", "voyager", "trailblazer"]);
  });

  test("choosing the age band clears the override; others are kept", () => {
    const b = setBand({ planets: "voyager", numbers: "voyager" }, "planets", "explorer", "explorer");
    expect(b).toEqual({ numbers: "voyager" });
    expect(setBand(undefined, "time", "voyager", "explorer")).toEqual({ time: "voyager" });
    expect(setBand({ time: "voyager" }, "time", "nope", "explorer")).toEqual({});
  });
});

describe("BUD-10 buddy grows up", () => {
  test("from 8 the buddy talks like a coach; teens and adults can make it quiet", async () => {
    const { buddyStyle, buddyVoice, buddyQuiet } = await import("./bands.js");
    expect([5, 7, 8, 12, 17, 18, 30].map(buddyStyle)).toEqual(["playful", "playful", "coach", "coach", "coach", "partner", "partner"]);
    expect(buddyVoice("tumi", 7)).toBe("tumi");
    expect(buddyVoice("tumi", 8)).toBe("tumi:coach");
    expect(buddyVoice(null, 10)).toBe("zip:coach");
    expect(buddyQuiet(12, "quiet")).toBe(false);
    expect(buddyQuiet(13, "quiet")).toBe(true);
    expect(buddyQuiet(40, null)).toBe(false);
  });
});

test("ONB-08: an adult may skip the birth date and gets the study-partner tone", async () => {
  const { ageFrom, isAdult, buddyVoice, bandForAge, ADULT_AGE } = await import("./bands.js");
  expect(ageFrom(null)).toBe(ADULT_AGE);
  expect(ageFrom(undefined)).toBe(ADULT_AGE);
  expect(isAdult(ageFrom(null))).toBe(true);
  expect(bandForAge(ageFrom(null))).toBe("trailblazer");
  expect(buddyVoice("kiki", 40)).toBe("kiki:partner");
  expect(buddyVoice(null, 40)).toBe("zip:partner");
  expect(buddyVoice("kiki", 10)).toBe("kiki:coach");
  expect(buddyVoice("kiki", 5)).toBe("kiki");
});
