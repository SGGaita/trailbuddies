import { buildLesson, hotspotBox, hotspotFromCorners, hotspotFromDrag, hotspotsFor, nameHotspot, newScene, planHunt, sceneCrop, tapHotspot, withArticle } from "./index.js";
import { rng } from "./random.js";

const item = (id) => ({ id, label: id, shape: id });
const items = ["triangle", "circle", "square", "rectangle", "star"].map(item);
const scene = {
  id: "town",
  image: "img-town",
  alt: "A town square",
  hotspots: [
    { id: "roof", item: "triangle", label: "red roof", shape: "polygon", points: [[10, 30], [20, 10], [30, 30]] },
    { id: "clock", item: "circle", label: "clock", shape: "circle", points: [[50, 20], [56, 20]] },
    { id: "flowers", item: "circle", label: "flower bed", shape: "circle", points: [[70, 85], [78, 85]] },
    { id: "window", item: "square", label: "bakery window", shape: "rect", points: [[60, 40], [70, 50]] },
    { id: "door", item: "rectangle", label: "orange door", shape: "rect", points: [[40, 55], [46, 75]] },
    { id: "flag", item: "star", label: "star on the flag", shape: "circle", points: [[85, 15], [88, 15]] },
    { id: "bench", label: "bench", shape: "rect", points: [[20, 80], [35, 88]] },
  ],
};
const unit = {
  id: "hunt", subject: "shapes", title: "Hunt", band: "sprout", items, scenes: [scene],
  lessons: [
    { id: "hunt-1", title: "1", focus: ["triangle", "circle", "square"], exercises: [{ type: "listen-tap" }, { type: "scene-hunt" }, { type: "listen-tap" }] },
    { id: "hunt-2", title: "2", focus: ["rectangle", "star"], review: ["circle"], exercises: [{ type: "scene-hunt" }, { type: "listen-tap" }, { type: "scene-hunt" }] },
  ],
};

describe("LES-21 scene hunt", () => {
  test("a step asks for 3–5 things in the picture, the lesson's new ones first", () => {
    for (const level of [1, 2, 3]) {
      const step = buildLesson(unit, 1, { level, band: "sprout", r: rng(level) }).steps.find((s) => s.type === "scene-hunt");
      expect(step.extra.scene.id).toBe("town");
      expect(step.extra.targets.slice(0, 2).sort()).toEqual(["rectangle", "star"]);
      expect(step.extra.targets.length).toBe(Math.min(5, level + 2));
      expect(step.say).toBe(step.extra.asks[0]);
      expect(step.extra.asks[0]).toMatch(/^Find an? (rectangle|star)!$/);
    }
    // Lesson 1 only has three items introduced: three targets at any level.
    const s1 = buildLesson(unit, 0, { level: 3, band: "sprout", r: rng(4) }).steps.find((s) => s.type === "scene-hunt");
    expect(s1.extra.targets.sort()).toEqual(["circle", "square", "triangle"]);
  });

  test("find what the buddy asks for; either circle counts; a miss names what was tapped", () => {
    const hunt = { scene, targets: ["triangle", "circle", "star"] };
    expect(tapHotspot(hunt, [], "roof")).toEqual({ correct: true, finished: false, item: "triangle", tapped: "red roof" });
    expect(tapHotspot(hunt, ["triangle"], "bench")).toEqual({ correct: false, finished: false, tapped: "bench" });
    expect(tapHotspot(hunt, ["triangle"], "flowers").correct).toBe(true);
    expect(tapHotspot(hunt, ["triangle"], "clock").correct).toBe(true);
    expect(tapHotspot(hunt, ["triangle"], "flag").correct).toBe(false); // not asked for yet
    expect(tapHotspot(hunt, ["triangle", "circle"], "flag")).toMatchObject({ correct: true, finished: true });
    expect(hotspotsFor(scene, "circle")).toEqual(["clock", "flowers"]);
  });

  test("hotspot boxes in % of the picture; a unit without a scene falls back", () => {
    expect(hotspotBox(scene.hotspots[1])).toEqual({ left: 44, top: 14, width: 12, height: 12, round: true });
    expect(hotspotBox(scene.hotspots[0])).toEqual({ left: 10, top: 10, width: 20, height: 20, round: false });
    const plain = { ...unit, scenes: undefined };
    expect(buildLesson(plain, 0, { level: 2, band: "sprout", r: rng(1) }).steps[2].type).toBe("listen-tap");
    expect(planHunt([scene], [item("dog"), item("cat")], { level: 2, r: rng(1) })).toBeNull();
    expect(withArticle("oval")).toBe("an oval");
  });
});

describe("drawing scenes in /admin (LES-21)", () => {
  test("pictures are cropped to 16:10 from the centre, at most 1600 wide", () => {
    expect(sceneCrop(4000, 3000)).toEqual({ sx: 0, sy: 250, sw: 4000, sh: 2500, ow: 1600, oh: 1000 });
    expect(sceneCrop(1000, 400)).toEqual({ sx: 180, sy: 0, sw: 640, sh: 400, ow: 640, oh: 400 });
  });

  test("a drag makes a box or a circle; a slip makes nothing; corners make a polygon", () => {
    expect(hotspotFromDrag("rect", [30, 40], [10, 20], [])).toEqual({ id: "rect", label: "", shape: "rect", points: [[10, 20], [30, 40]] });
    const c = hotspotFromDrag("circle", [40, 20], [60, 50], ["circle"]);
    expect(c).toMatchObject({ id: "circle-2", shape: "circle", points: [[50, 35], [60, 50]] });
    expect(hotspotBox(c)).toMatchObject({ left: 40, top: 20, width: 20, height: 30, round: true });
    expect(hotspotFromDrag("rect", [10, 10], [10.5, 30], [])).toBeNull();
    expect(hotspotFromCorners([[10, 10], [20, 5]], [])).toBeNull();
    expect(hotspotFromCorners([[10, 10], [20, 5], [130, 30]], []).points).toEqual([[10, 10], [20, 5], [100, 30]]);
  });

  test("naming a drawn hotspot gives it a matching id once; a scene gets a free id", () => {
    const h = nameHotspot({ id: "rect-2", label: "", shape: "rect", points: [] }, "Red roof", ["rect-2", "red-roof"]);
    expect(h).toMatchObject({ id: "red-roof-2", label: "Red roof" });
    expect(nameHotspot(h, "Big red roof", ["red-roof-2"]).id).toBe("red-roof-2");
    expect(newScene("img-x", ["scene"])).toEqual({ id: "scene-2", image: "img-x", alt: "", hotspots: [] });
  });
});
