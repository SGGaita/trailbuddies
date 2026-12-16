/**
 * RWD-06: treasure room pictures drawn in code (an SVG art generator, so it may use raw
 * colours, like lib/art.js). Each thing is drawn in a 0 0 100 100 box. Staff can replace any of
 * them with an uploaded picture in /admin (brand slot "room.<id>").
 */

const OUT = 'stroke="#5b4636" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

/** @type {Record<string, string>} SVG markup without the outer <svg>. */
const THINGS = {
  rug: `<ellipse cx="50" cy="66" rx="44" ry="18" fill="#e8664a" ${OUT}/><ellipse cx="50" cy="66" rx="31" ry="11" fill="#ffc83d"/><ellipse cx="50" cy="66" rx="17" ry="5.5" fill="#43b66a"/>`,
  plant: `<path d="M30 62h40l-6 30H36z" fill="#c4521f" ${OUT}/><path d="M50 62C48 44 36 36 24 34c2 14 12 24 26 28z" fill="#43b66a" ${OUT}/><path d="M50 62c2-20 14-30 28-32-2 16-14 28-28 32z" fill="#58cc02" ${OUT}/><path d="M50 62V20" ${OUT}/><path d="M50 30c-8-6-10-14-8-20 8 2 12 10 8 20z" fill="#43b66a" ${OUT}/>`,
  lamp: `<path d="M30 18h40l10 30H20z" fill="#ffc83d" ${OUT}/><path d="M50 48v38" ${OUT}/><ellipse cx="50" cy="88" rx="18" ry="5" fill="#a879e8" ${OUT}/><circle cx="50" cy="54" r="0" />`,
  painting: `<rect x="12" y="18" width="76" height="60" rx="4" fill="#b07a43" ${OUT}/><rect x="20" y="26" width="60" height="44" fill="#e3f1fd"/><path d="M20 70l18-22 12 14 10-10 20 18z" fill="#43b66a"/><circle cx="66" cy="38" r="7" fill="#ffc83d"/>`,
  beanbag: `<path d="M14 80c-4-26 14-50 36-50s40 24 36 50c-10 8-62 8-72 0z" fill="#168be8" ${OUT}/><path d="M32 52c6-6 30-6 36 0" stroke="#0e66b8" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  clock: `<circle cx="50" cy="50" r="36" fill="#fff5e3" ${OUT}/><circle cx="50" cy="50" r="36" fill="none" stroke="#e8664a" stroke-width="6"/><path d="M50 50V28M50 50l14 8" ${OUT}/><circle cx="50" cy="50" r="3.5" fill="#5b4636"/>`,
  toybox: `<rect x="14" y="44" width="72" height="44" rx="5" fill="#ff8755" ${OUT}/><path d="M10 44h80l-6-12H16z" fill="#ffc83d" ${OUT}/><circle cx="36" cy="66" r="7" fill="#168be8"/><path d="M58 58l8 14h-16z" fill="#43b66a"/><circle cx="34" cy="26" r="8" fill="#a879e8" ${OUT}/>`,
  bookshelf: `<rect x="18" y="8" width="64" height="84" rx="4" fill="#b07a43" ${OUT}/><path d="M18 36h64M18 64h64" ${OUT}/><rect x="25" y="14" width="7" height="22" fill="#e8664a"/><rect x="34" y="18" width="7" height="18" fill="#168be8"/><rect x="43" y="14" width="7" height="22" fill="#43b66a"/><rect x="26" y="42" width="7" height="22" fill="#ffc83d"/><rect x="35" y="44" width="7" height="20" fill="#a879e8"/><rect x="58" y="70" width="7" height="22" fill="#ff8755"/><rect x="67" y="72" width="7" height="20" fill="#168be8"/>`,
  bed: `<rect x="8" y="50" width="84" height="30" rx="6" fill="#e3f1fd" ${OUT}/><rect x="8" y="36" width="16" height="52" rx="4" fill="#b07a43" ${OUT}/><rect x="14" y="44" width="22" height="12" rx="6" fill="#fff" ${OUT}/><path d="M36 50h56v18H36z" fill="#a879e8" ${OUT}/><path d="M88 80v8" ${OUT}/>`,
  fish: `<rect x="16" y="26" width="68" height="58" rx="12" fill="#bfe3f5" ${OUT}/><path d="M16 40h68" stroke="#7cc0f7" stroke-width="3"/><path d="M38 60c8-10 22-10 28 0-6 10-20 10-28 0z" fill="#ff8755" ${OUT}/><path d="M38 60l-10-8v16z" fill="#ff8755" ${OUT}/><circle cx="58" cy="58" r="2.5" fill="#5b4636"/><path d="M28 84c4-8 8-8 10 0M60 84c4-8 8-8 10 0" stroke="#43b66a" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  bunny: `<ellipse cx="50" cy="68" rx="26" ry="20" fill="#f4efe6" ${OUT}/><circle cx="50" cy="44" r="16" fill="#f4efe6" ${OUT}/><path d="M42 30c-6-16-4-24 2-24s6 10 4 24M58 30c6-16 4-24-2-24s-6 10-4 24" fill="#f4efe6" ${OUT}/><circle cx="44" cy="42" r="2.5" fill="#5b4636"/><circle cx="56" cy="42" r="2.5" fill="#5b4636"/><path d="M48 49l2 2 2-2" stroke="#e8664a" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  kitten: `<ellipse cx="50" cy="70" rx="24" ry="18" fill="#ffb74d" ${OUT}/><circle cx="50" cy="44" r="18" fill="#ffb74d" ${OUT}/><path d="M35 34l-3-16 12 8M65 34l3-16-12 8" fill="#ffb74d" ${OUT}/><circle cx="43" cy="42" r="2.8" fill="#5b4636"/><circle cx="57" cy="42" r="2.8" fill="#5b4636"/><path d="M47 50l3 3 3-3M36 50h-10M64 50h10" stroke="#5b4636" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M74 72c10 0 12-12 6-16" ${OUT} fill="none"/>`,
  puppy: `<ellipse cx="50" cy="70" rx="26" ry="18" fill="#d9a66b" ${OUT}/><circle cx="50" cy="44" r="18" fill="#d9a66b" ${OUT}/><path d="M33 34c-10 4-12 20-4 24M67 34c10 4 12 20 4 24" fill="#8a5a33" ${OUT}/><circle cx="43" cy="42" r="2.8" fill="#5b4636"/><circle cx="57" cy="42" r="2.8" fill="#5b4636"/><ellipse cx="50" cy="51" rx="5" ry="3.5" fill="#5b4636"/><path d="M50 55v4" stroke="#5b4636" stroke-width="2.5"/>`,
};

/** Wallpapers: a fill and a repeating motif drawn on the wall. */
const WALLS = {
  default: { fill: "#fdf3d3", motif: "" },
  "wall-stripes": { fill: "#e3f1fd", motif: `<rect x="0" y="0" width="10" height="20" fill="#cfe6fb"/>` },
  "wall-stars": { fill: "#2b3f73", motif: `<path d="M10 4l1.8 4 4.2.4-3.2 2.8 1 4.2-3.8-2.2-3.8 2.2 1-4.2-3.2-2.8 4.2-.4z" fill="#ffc83d"/>` },
  "wall-leaves": { fill: "#e3f5ea", motif: `<path d="M6 14c0-6 4-10 10-10 0 6-4 10-10 10z" fill="#8fd3a3"/>` },
};
/** Floors: a fill and a repeating motif. */
const FLOORS = {
  default: { fill: "#e7d3a6", motif: `<path d="M0 10h20" stroke="#d2b886" stroke-width="1.5"/>` },
  "floor-grass": { fill: "#a8dc55", motif: `<path d="M4 16l2-6 2 6M12 18l2-7 2 7" stroke="#6cc23a" stroke-width="1.5" fill="none"/>` },
  "floor-carpet": { fill: "#c7a4f5", motif: `<circle cx="10" cy="10" r="2" fill="#b48cf0"/>` },
  "floor-tiles": { fill: "#ffffff", motif: `<rect x="0" y="0" width="10" height="10" fill="#e8e3da"/><rect x="10" y="10" width="10" height="10" fill="#e8e3da"/>` },
};

/** SVG markup for a furniture or pet thing, or "" if unknown. @param {string} id */
export const roomThingSvg = (id) => THINGS[id] || "";

/** @param {string} id */
export const isSurface = (id) => Object.hasOwn(WALLS, id) || Object.hasOwn(FLOORS, id);

/**
 * A small square swatch of a wallpaper or floor, for its shop and "My things" card.
 * @param {string} id
 */
export function surfaceSwatchSvg(id) {
  const s = WALLS[id] || FLOORS[id];
  if (!s) return "";
  return `<defs><pattern id="sw-${id}" width="20" height="20" patternUnits="userSpaceOnUse">${s.motif}</pattern></defs><rect x="8" y="8" width="84" height="84" rx="14" fill="${s.fill}" ${OUT}/><rect x="10" y="10" width="80" height="80" rx="12" fill="url(#sw-${id})"/>`;
}

/**
 * The room's background: wallpaper on the top 62%, the floor below, a window in the middle.
 * Drawn in a 0 0 1000 620 box so the spots can be placed in percent.
 * @param {string | null} wallpaper @param {string | null} floor
 */
export function roomBackdropSvg(wallpaper, floor) {
  const w = WALLS[wallpaper || "default"] || WALLS.default;
  const f = FLOORS[floor || "default"] || FLOORS.default;
  return `<defs>
    <pattern id="room-wall" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="scale(2.4)">${w.motif}</pattern>
    <pattern id="room-floor" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="scale(2.4)">${f.motif}</pattern>
  </defs>
  <rect x="0" y="0" width="1000" height="384" fill="${w.fill}"/><rect x="0" y="0" width="1000" height="384" fill="url(#room-wall)"/>
  <rect x="0" y="384" width="1000" height="236" fill="${f.fill}"/><rect x="0" y="384" width="1000" height="236" fill="url(#room-floor)"/>
  <rect x="0" y="378" width="1000" height="12" fill="#b07a43"/>
  <rect x="380" y="70" width="240" height="180" rx="18" fill="#bfe3f5" stroke="#ffffff" stroke-width="12"/>
  <path d="M500 76v168M386 160h228" stroke="#ffffff" stroke-width="8"/>
  <circle cx="570" cy="120" r="18" fill="#ffe066"/>`;
}
