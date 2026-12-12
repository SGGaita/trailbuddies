import { BRAND_SLOTS, brandChanges, brandCrop, brandProblem, loadProgress, splashPhase, SPLASH_MIN_MS, SPLASH_SLOW_MS } from "./brand.js";

describe("CMS-16 brand assets", () => {
  test("slots: logo, wordmark, icon, splash and a nav icon for each area's items", () => {
    const ids = BRAND_SLOTS.map((s) => s.id);
    expect(ids.slice(0, 4)).toEqual(["logo", "wordmark", "icon", "splash"]);
    expect(ids).toContain("learner.games");
    expect(ids).toContain("family.settings");
    expect(ids).toContain("teach.classroom");
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("PNG and WebP only, big enough, and icons roughly square", () => {
    expect(brandProblem("icon", { type: "image/png", width: 1024, height: 1024 })).toBeNull();
    expect(brandProblem("icon", { type: "image/svg+xml", width: 1024, height: 1024 })).toBe("brand.err.type");
    expect(brandProblem("icon", { type: "image/jpeg", width: 1024, height: 1024 })).toBe("brand.err.type");
    expect(brandProblem("icon", { type: "image/webp", width: 300, height: 300 })).toBe("brand.err.small");
    expect(brandProblem("learner.games", { type: "image/png", width: 400, height: 200 })).toBe("brand.err.square");
    expect(brandProblem("logo", { type: "image/png", width: 1263, height: 600 })).toBeNull();
    expect(brandProblem("nope", { type: "image/png", width: 999, height: 999 })).toBe("brand.err.slot");
  });

  test("whole pictures keep their shape; icons are the centre square", () => {
    expect(brandCrop("logo", 2400, 1200)).toEqual({ sx: 0, sy: 0, sw: 2400, sh: 1200, ow: 1200, oh: 600 });
    expect(brandCrop("logo", 800, 400)).toMatchObject({ ow: 800, oh: 400 });
    expect(brandCrop("icon", 1200, 1000)).toEqual({ sx: 100, sy: 0, sw: 1000, sh: 1000, ow: 1000, oh: 1000 });
    expect(brandCrop("family.home", 512, 512)).toMatchObject({ ow: 256, oh: 256 });
  });

  test("the reviewer sees which slots changed", () => {
    expect(brandChanges({ logo: { asset: "a" } }, { logo: { asset: "b" }, icon: { asset: "c" } })).toEqual(["logo", "icon"]);
    expect(brandChanges(null, {})).toEqual([]);
  });

  test("the splash stays a moment, hands over when ready and says when it's slow", () => {
    expect(splashPhase({ ready: true, elapsed: 100 })).toBe("show");
    expect(splashPhase({ ready: true, elapsed: SPLASH_MIN_MS })).toBe("done");
    expect(splashPhase({ ready: false, elapsed: SPLASH_SLOW_MS - 1 })).toBe("show");
    expect(splashPhase({ ready: false, elapsed: SPLASH_SLOW_MS })).toBe("slow");
  });

  test("progress: packs first, then recordings", () => {
    expect(loadProgress(null)).toBeNull();
    expect(loadProgress({ packs: { done: 2, total: 5 } })).toEqual({ value: 0.4, key: "splash.packs", vars: { done: 3, total: 5 } });
    expect(loadProgress({ packs: { done: 5, total: 5 }, audio: { done: 1, total: 4 } })).toMatchObject({ key: "splash.voices", value: 0.25 });
    expect(loadProgress({ packs: { done: 5, total: 5 } })).toBeNull();
  });
});
