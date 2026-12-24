// CMS-16 brand assets: staff upload the logo, wordmark, app icon, splash art and navigation
// icons in /admin instead of them being built into the app. Published like units and sounds.

/** Navigation icons, by area. Ids are "<area>.<item>". */
export const NAV_ICONS = {
  learner: ["map", "games", "shop", "room", "badges", "wishes"],
  family: ["home", "progress", "create", "rewards", "settings"],
  teach: ["home", "class", "assign", "progress", "badges", "classroom"],
};

/**
 * RWD-06: treasure room things staff can replace with an uploaded picture ("room.<id>"); same ids
 * as economy.json's room list. Without one, the drawn picture is used.
 */
export const ROOM_ART = [
  "rug",
  "plant",
  "lamp",
  "painting",
  "beanbag",
  "clock",
  "toybox",
  "bookshelf",
  "bed",
  "fish",
  "bunny",
  "kitten",
  "puppy",
  "wall-stripes",
  "wall-stars",
  "wall-leaves",
  "floor-grass",
  "floor-carpet",
  "floor-tiles",
];

/** RWD-07: stickers staff can replace with a picture ("sticker.<id>"); same ids as economy.json's albums. */
export const STICKER_ART = [
  "ocean-fish",
  "ocean-octopus",
  "ocean-whale",
  "ocean-crab",
  "ocean-starfish",
  "ocean-turtle",
  "ocean-jellyfish",
  "ocean-shell",
  "ocean-dolphin",
  "ocean-seahorse",
  "ocean-shark",
  "ocean-boat",
  "safari-lion",
  "safari-elephant",
  "safari-giraffe",
  "safari-zebra",
  "safari-hippo",
  "safari-monkey",
  "safari-rhino",
  "safari-cheetah",
  "safari-parrot",
  "safari-tree",
  "safari-tent",
  "safari-sun",
  "space-rocket",
  "space-moon",
  "space-planet",
  "space-star",
  "space-comet",
  "space-astronaut",
  "space-alien",
  "space-ufo",
  "space-satellite",
  "space-telescope",
  "space-earth",
  "space-meteor",
];

/** RWD-10: memory card backs and trail decorations staff can replace ("look.<id>"); same ids as economy.json's looks. */
export const LOOK_ART = [
  "cards-ocean",
  "cards-jungle",
  "cards-space",
  "cards-candy",
  "trail-flowers",
  "trail-flags",
  "trail-balloons",
  "trail-lanterns",
];

/**
 * Every brand slot. `whole`: kept whole, fitted inside `out` px; `square`: centre square of
 * `out` px. `min`: the smallest the upload may be (the shorter side for whole pictures).
 * @type {{ id: string, group: "brand" | "nav" | "room" | "stickers" | "looks", shape: "whole" | "square", out: number, min: number }[]}
 */
export const BRAND_SLOTS = [
  { id: "logo", group: "brand", shape: "whole", out: 1200, min: 300 },
  { id: "wordmark", group: "brand", shape: "whole", out: 1200, min: 120 },
  { id: "icon", group: "brand", shape: "square", out: 1024, min: 512 },
  { id: "splash", group: "brand", shape: "whole", out: 1600, min: 600 },
  ...Object.entries(NAV_ICONS).flatMap(([area, items]) =>
    items.map((item) => ({ id: `${area}.${item}`, group: /** @type {"nav"} */ ("nav"), shape: /** @type {"square"} */ ("square"), out: 256, min: 96 })),
  ),
  ...ROOM_ART.map((id) => ({ id: `room.${id}`, group: /** @type {"room"} */ ("room"), shape: /** @type {"square"} */ ("square"), out: 512, min: 128 })),
  ...STICKER_ART.map((id) => ({ id: `sticker.${id}`, group: /** @type {"stickers"} */ ("stickers"), shape: /** @type {"square"} */ ("square"), out: 256, min: 96 })),
  ...LOOK_ART.map((id) => ({ id: `look.${id}`, group: /** @type {"looks"} */ ("looks"), shape: /** @type {"square"} */ ("square"), out: 512, min: 128 })),
];

/** PNG and WebP only: they keep see-through backgrounds, and can't carry scripts like SVG. */
export const BRAND_TYPES = ["image/png", "image/webp"];

/** @param {string} id */
export const brandSlot = (id) => BRAND_SLOTS.find((s) => s.id === id) || null;

/**
 * What's wrong with a picture for a slot, as an i18n key, or null if it's fine.
 * @param {string} slotId @param {{ type: string, width: number, height: number }} pic
 */
export function brandProblem(slotId, pic) {
  const slot = brandSlot(slotId);
  if (!slot) return "brand.err.slot";
  if (!BRAND_TYPES.includes(pic.type)) return "brand.err.type";
  const short = Math.min(pic.width, pic.height);
  if (short < slot.min) return "brand.err.small";
  // Icons are cropped to a square; a very long picture would lose too much.
  if (slot.shape === "square" && Math.max(pic.width, pic.height) > short * 1.25) return "brand.err.square";
  return null;
}

/**
 * How big to draw a picture for a slot: whole pictures keep their shape inside `out`, squares
 * are the centre square. Returns the source crop and the output size.
 * @param {string} slotId @param {number} w @param {number} h
 */
export function brandCrop(slotId, w, h) {
  const slot = brandSlot(slotId) || BRAND_SLOTS[0];
  if (slot.shape === "square") {
    const s = Math.min(w, h);
    const out = Math.min(slot.out, s);
    return { sx: Math.round((w - s) / 2), sy: Math.round((h - s) / 2), sw: s, sh: s, ow: out, oh: out };
  }
  const k = Math.min(1, slot.out / Math.max(w, h));
  return { sx: 0, sy: 0, sw: w, sh: h, ow: Math.round(w * k), oh: Math.round(h * k) };
}

/** Changes between two brand documents, for the reviewer (slot ids). */
export function brandChanges(before, after) {
  const a = before || {};
  const b = after || {};
  return BRAND_SLOTS.map((s) => s.id).filter((id) => (a[id]?.asset || null) !== (b[id]?.asset || null));
}

/** ONB-15 splash timing: stays at least this long so it doesn't flash. */
export const SPLASH_MIN_MS = 800;
/** After this long it offers "Still getting ready…" and Try again. */
export const SPLASH_SLOW_MS = 8000;

/**
 * Where the launch splash is: "show" while starting, "slow" when it's taking a while, "done" once
 * the app is ready and the minimum time has passed.
 * @param {{ ready: boolean, elapsed: number }} s
 */
export function splashPhase({ ready, elapsed }) {
  if (ready && elapsed >= SPLASH_MIN_MS) return "done";
  if (!ready && elapsed >= SPLASH_SLOW_MS) return "slow";
  return "show";
}

/**
 * Progress for the splash and loading view: a fraction 0-1 and what to say, from the content
 * download (packs, then recordings), or null when there's nothing to show.
 * @param {{ packs?: { done: number, total: number }, audio?: { done: number, total: number } } | null} p
 */
export function loadProgress(p) {
  const packs = p?.packs;
  const audio = p?.audio;
  if (packs && packs.total > 0 && packs.done < packs.total)
    return { value: packs.done / packs.total, key: "splash.packs", vars: { done: packs.done + 1, total: packs.total } };
  if (audio && audio.total > 0 && audio.done < audio.total)
    return { value: audio.done / audio.total, key: "splash.voices", vars: {} };
  return null;
}
