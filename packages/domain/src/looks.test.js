import { readFileSync } from "node:fs";
import { cardBacks, decorationSpots, lookInUse, withLook } from "./looks.js";
import { layoutTrail } from "./trail.js";
import { BRAND_SLOTS, LOOK_ART } from "./brand.js";

const { looks } = JSON.parse(readFileSync(new URL("../../content/src/economy.json", import.meta.url), "utf8"));

test("RWD-10: a bought card back can be picked, and only bought ones are offered", () => {
  expect(cardBacks([], looks)).toEqual([]);
  expect(cardBacks(["cards-space", "trail-flags", "rug"], looks).map((l) => l.id)).toEqual(["cards-space"]);
});

test("RWD-10: one look of each kind is in use, and the rest of the room stays", () => {
  const owned = ["cards-space", "trail-flags"];
  let room = withLook({ spots: { 2: "rug" }, wallpaper: null, floor: null }, "cards", "cards-space");
  room = withLook(room, "trail", "trail-flags");
  expect(room).toEqual({ spots: { 2: "rug" }, wallpaper: null, floor: null, cards: "cards-space", trail: "trail-flags" });
  expect(lookInUse(room, "cards", owned, looks)).toBe("cards-space");
  expect(lookInUse(withLook(room, "trail", null), "trail", owned, looks)).toBeNull();
  // A reversed purchase, a look of the wrong kind, or no room at all: the built-in look.
  expect(lookInUse(room, "cards", [], looks)).toBeNull();
  expect(lookInUse({ cards: "trail-flags" }, "cards", owned, looks)).toBeNull();
  expect(lookInUse(undefined, "trail", owned, looks)).toBeNull();
});

test("RWD-10: decorations line the path without touching stones or banners", () => {
  const units = ["a", "b", "c"].map((id) => ({
    id,
    title: id,
    status: "ready",
    lessonIds: [1, 2, 3, 4, 5].map((n) => `${id}-${n}`),
  }));
  for (const review of [false, true]) {
    const trail = layoutTrail(units, { "a-1": 3 }, { review });
    const spots = decorationSpots(trail);
    expect(spots.length).toBeGreaterThan(units.length * 4);
    expect(new Set(spots.map((s) => s.id)).size).toBe(spots.length);
    for (const s of spots) {
      for (const o of spots) if (o !== s) expect(Math.hypot(o.x - s.x, o.y - s.y)).toBeGreaterThanOrEqual(56);
      expect(s.x).toBeGreaterThanOrEqual(30);
      expect(s.x).toBeLessThanOrEqual(trail.width - 30);
      for (const n of trail.nodes)
        if (n.kind !== "banner") expect(Math.hypot(n.x - s.x, n.y - s.y)).toBeGreaterThanOrEqual(68);
    }
  }
});

test("RWD-10: every look has a price in range and can get a staff picture", () => {
  expect(LOOK_ART).toEqual(looks.map((l) => l.id));
  for (const l of looks) {
    expect(l.price).toBeGreaterThanOrEqual(40);
    expect(l.price).toBeLessThanOrEqual(90);
    expect(BRAND_SLOTS.some((s) => s.id === `look.${l.id}` && s.group === "looks")).toBe(true);
  }
});
