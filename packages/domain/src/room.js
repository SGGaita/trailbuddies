/**
 * RWD-06 Treasure room: things bought in the shop go in the buddy's room. Furniture and pets
 * sit in spots (wall things on the two wall spots, the rest on the four floor spots);
 * wallpaper and floors change the whole room. The layout is part of the learner profile
 * (`room`), so it saves and syncs like the outfit.
 */

/** @typedef {{ id: string, kind: "furniture" | "pet" | "wallpaper" | "floor", place?: "wall" | "floor", price: number }} RoomThing */
/** @typedef {{ spots: Record<string, string>, wallpaper: string | null, floor: string | null }} RoomLayout */

/** The six spots: where each sits in a 100 x 62 room (percent) and what goes there. */
export const ROOM_SPOTS = /** @type {const} */ ([
  { id: "0", place: "wall", x: 16, y: 14 },
  { id: "1", place: "wall", x: 64, y: 10 },
  { id: "2", place: "floor", x: 8, y: 66 },
  { id: "3", place: "floor", x: 30, y: 74 },
  { id: "4", place: "floor", x: 70, y: 70 },
  { id: "5", place: "floor", x: 86, y: 52 },
]);

/** An empty room: the built-in wallpaper and floor (null), nothing placed. @returns {RoomLayout} */
export const emptyRoom = () => ({ spots: {}, wallpaper: null, floor: null });

/**
 * A layout from whatever was stored, keeping only things the learner owns in spots that exist.
 * Things a grown-up reversed (or that no longer exist) quietly leave the room.
 * @param {any} room
 * @param {string[]} owned
 * @param {RoomThing[]} things
 * @returns {RoomLayout}
 */
export function roomLayout(room, owned, things) {
  const by = Object.fromEntries(things.map((t) => [t.id, t]));
  const has = (id, kinds) => typeof id === "string" && owned.includes(id) && kinds.includes(by[id]?.kind);
  /** @type {Record<string, string>} */
  const spots = {};
  for (const s of ROOM_SPOTS) {
    const id = room?.spots?.[s.id];
    if (has(id, ["furniture", "pet"]) && fits(by[id], s) && !Object.values(spots).includes(id)) spots[s.id] = id;
  }
  return {
    spots,
    wallpaper: has(room?.wallpaper, ["wallpaper"]) ? room.wallpaper : null,
    floor: has(room?.floor, ["floor"]) ? room.floor : null,
  };
}

/** Can this thing go in this spot? @param {RoomThing | undefined} thing @param {{ place: string }} spot */
export const fits = (thing, spot) => !!thing && (thing.kind === "furniture" || thing.kind === "pet") && (thing.place || "floor") === spot.place;

/**
 * Put a thing in a spot. It moves if it was elsewhere; whatever was in the spot goes back to
 * "My things". Returns the same layout when it doesn't fit.
 * @param {RoomLayout} layout @param {RoomThing} thing @param {string} spotId
 * @returns {RoomLayout}
 */
export function placeThing(layout, thing, spotId) {
  const spot = ROOM_SPOTS.find((s) => s.id === spotId);
  if (!spot || !fits(thing, spot)) return layout;
  const spots = Object.fromEntries(Object.entries(layout.spots).filter(([, id]) => id !== thing.id));
  spots[spotId] = thing.id;
  return { ...layout, spots };
}

/** Take whatever is in a spot back to "My things". @param {RoomLayout} layout @param {string} spotId */
export function clearSpot(layout, spotId) {
  const spots = { ...layout.spots };
  delete spots[spotId];
  return { ...layout, spots };
}

/**
 * Use a wallpaper or floor (or the built-in one again with the same id: it toggles off).
 * @param {RoomLayout} layout @param {RoomThing} thing
 */
export function setSurface(layout, thing) {
  if (thing.kind !== "wallpaper" && thing.kind !== "floor") return layout;
  const key = thing.kind === "wallpaper" ? "wallpaper" : "floor";
  return { ...layout, [key]: layout[key] === thing.id ? null : thing.id };
}

/** Spots a thing could go in (to light them up while it's picked). @param {RoomThing | undefined} thing */
export const spotsFor = (thing) => ROOM_SPOTS.filter((s) => fits(thing, s)).map((s) => s.id);
