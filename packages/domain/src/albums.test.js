import { readFileSync } from "node:fs";
import { albumProblems, albumProgress, findPack, packCompletesAlbum } from "./albums.js";

const economy = JSON.parse(readFileSync(new URL("../../content/src/economy.json", import.meta.url), "utf8"));
const ocean = {
  id: "ocean",
  stickers: ["a", "b", "c", "d"],
  packs: [
    { id: "p1", price: 20, stickers: ["a", "b"] },
    { id: "p2", price: 25, stickers: ["c", "d"] },
  ],
};

test("RWD-07: the built-in albums can always be finished and nothing is sold twice", () => {
  expect(albumProblems(economy.albums)).toEqual([]);
  expect(economy.albums.map((a) => a.stickers.length)).toEqual([12, 12, 12]);
});

test("RWD-07: a bad album is caught", () => {
  const bad = { ...ocean, packs: [{ id: "p1", price: 1, stickers: ["a", "a2"] }, { id: "p2", price: 1, stickers: ["a"] }] };
  expect(albumProblems([bad])).toEqual([
    "p1: a2 is not in the ocean album",
    "a is in both p1 and p2",
    "b is in no pack of ocean",
    "c is in no pack of ocean",
    "d is in no pack of ocean",
  ]);
});

test("RWD-07: owning a pack fills its stickers; the last pack finishes the album", () => {
  const [one] = albumProgress([ocean], ["p1", "hat-crown"]);
  expect(one).toMatchObject({ have: ["a", "b"], total: 4, full: false });
  expect(one.packs.map((p) => p.owned)).toEqual([true, false]);
  expect(packCompletesAlbum([ocean], ["p1"], "p2")).toBe(true);
  expect(packCompletesAlbum([ocean], [], "p2")).toBe(false);
  expect(packCompletesAlbum([ocean], ["p1", "p2"], "p2")).toBe(false);
  expect(albumProgress([ocean], ["p1", "p2"])[0].full).toBe(true);
  expect(findPack([ocean], "p2").album.id).toBe("ocean");
  expect(findPack([ocean], "nope")).toBeNull();
});

test("RWD-07: every sticker can get a staff picture", async () => {
  const { STICKER_ART, brandSlot } = await import("./brand.js");
  expect(STICKER_ART).toEqual(economy.albums.flatMap((a) => a.stickers));
  expect(brandSlot("sticker.ocean-whale")).toMatchObject({ group: "stickers" });
});
