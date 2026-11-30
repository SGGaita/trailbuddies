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
