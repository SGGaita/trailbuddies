import { clearSpot, emptyRoom, placeThing, roomLayout, spotsFor, setSurface } from "./room.js";

const THINGS = [
  { id: "rug", kind: "furniture", place: "floor", price: 30 },
  { id: "painting", kind: "furniture", place: "wall", price: 45 },
  { id: "kitten", kind: "pet", place: "floor", price: 120 },
  { id: "wall-stars", kind: "wallpaper", price: 60 },
  { id: "floor-grass", kind: "floor", price: 40 },
];
const by = Object.fromEntries(THINGS.map((t) => [t.id, t]));

test("RWD-06: things go in spots that fit, move when placed again, and come back out", () => {
  let r = emptyRoom();
  r = placeThing(r, by.rug, "2");
  expect(r.spots).toEqual({ 2: "rug" });
  // A floor thing can't go on the wall.
  expect(placeThing(r, by.rug, "0")).toBe(r);
  expect(spotsFor(by.painting)).toEqual(["0", "1"]);
  r = placeThing(r, by.painting, "1");
  // Placing the rug again moves it; the kitten takes its old spot.
  r = placeThing(r, by.rug, "3");
  r = placeThing(r, by.kitten, "2");
  expect(r.spots).toEqual({ 1: "painting", 2: "kitten", 3: "rug" });
  // Putting the rug on the kitten's spot sends the kitten back to My things.
  r = placeThing(r, by.rug, "2");
  expect(r.spots).toEqual({ 1: "painting", 2: "rug" });
  expect(clearSpot(r, "1").spots).toEqual({ 2: "rug" });
});

test("RWD-06: wallpaper and floor change the whole room and toggle back", () => {
  let r = setSurface(emptyRoom(), by["wall-stars"]);
  r = setSurface(r, by["floor-grass"]);
  expect(r).toMatchObject({ wallpaper: "wall-stars", floor: "floor-grass" });
  expect(setSurface(r, by["wall-stars"]).wallpaper).toBeNull();
  expect(setSurface(r, by.rug)).toBe(r);
});

test("RWD-06: a stored layout keeps only owned things in spots that fit", () => {
  const stored = { spots: { 0: "rug", 1: "painting", 2: "kitten", 3: "kitten", 9: "rug" }, wallpaper: "wall-stars", floor: "floor-grass" };
  expect(roomLayout(stored, ["painting", "kitten", "wall-stars"], THINGS)).toEqual({
    spots: { 1: "painting", 2: "kitten" },
    wallpaper: "wall-stars",
    floor: null,
  });
  expect(roomLayout(null, [], THINGS)).toEqual(emptyRoom());
});

test("RWD-06: every room thing in the economy can get a staff picture", async () => {
  const { readFileSync } = await import("node:fs");
  const { ROOM_ART, brandSlot } = await import("./brand.js");
  const economy = JSON.parse(readFileSync(new URL("../../content/src/economy.json", import.meta.url), "utf8"));
  expect(ROOM_ART).toEqual(economy.room.map((r) => r.id));
  expect(brandSlot("room.kitten")).toMatchObject({ group: "room", shape: "square" });
});
