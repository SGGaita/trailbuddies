/**
 * RWD-07: stickers drawn in code (an SVG art generator, so it may use raw colours). Each sticker
 * is a round die-cut sticker in a 0 0 100 100 box: a white rim, a coloured disc and a simple
 * picture. Staff can replace any of them with an uploaded picture in /admin ("sticker.<id>").
 */

const INK = "#3d3a4b";
const O = `stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 2.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;

/** Album backgrounds for the disc. */
const BG = { ocean: "#bfe3f5", safari: "#ffe7a8", space: "#2b3f73" };

/** @type {Record<string, string>} the picture on the disc */
const ART = {
  // Ocean
  "ocean-fish": `<path d="M28 50c10-14 34-14 42 0-8 14-32 14-42 0z" fill="#ff8755" ${O}/><path d="M28 50l-10-9v18z" fill="#ff8755" ${O}/>${eye(60, 47)}`,
  "ocean-octopus": `<path d="M30 52c0-16 9-24 20-24s20 8 20 24z" fill="#c77dde" ${O}/><path d="M32 52c-2 10-6 14-8 16M42 52c0 10-2 16-4 18M58 52c0 10 2 16 4 18M68 52c2 10 6 14 8 16" ${O} fill="none"/>${eye(44, 44)}${eye(56, 44)}`,
  "ocean-whale": `<path d="M22 54c0-14 16-20 34-18 14 2 22 10 22 18 0 8-12 14-28 14S22 64 22 54z" fill="#5a8fd8" ${O}/><path d="M78 52l8-10v18z" fill="#5a8fd8" ${O}/><path d="M40 30c0-6-4-8-4-8M40 30c0-6 4-8 4-8" ${O} fill="none"/>${eye(34, 50)}`,
  "ocean-crab": `<ellipse cx="50" cy="56" rx="20" ry="13" fill="#e8664a" ${O}/><path d="M30 50l-10-12M70 50l10-12" ${O}/><circle cx="20" cy="36" r="6" fill="#e8664a" ${O}/><circle cx="80" cy="36" r="6" fill="#e8664a" ${O}/>${eye(44, 50)}${eye(56, 50)}<path d="M34 66l-6 8M66 66l6 8" ${O}/>`,
  "ocean-starfish": `<path d="M50 20l8 20 22 2-17 14 6 22-19-12-19 12 6-22-17-14 22-2z" fill="#ffc83d" ${O}/>${eye(45, 46)}${eye(55, 46)}`,
  "ocean-turtle": `<ellipse cx="48" cy="54" rx="22" ry="15" fill="#43b66a" ${O}/><path d="M36 48l12-6 12 6-4 12H40z" fill="#8fd3a3"/><circle cx="76" cy="50" r="7" fill="#8fd3a3" ${O}/>${eye(78, 48, 2)}<path d="M30 66l-6 6M62 66l6 6" ${O}/>`,
  "ocean-jellyfish": `<path d="M30 50c0-14 9-22 20-22s20 8 20 22z" fill="#f4a3c8" ${O}/><path d="M36 50c-2 8 2 14-2 22M46 50c0 10-2 16 0 24M56 50c2 8-2 16 0 22M64 50c2 8-2 14 2 20" ${O} fill="none"/>${eye(44, 42)}${eye(56, 42)}`,
  "ocean-shell": `<path d="M50 24L24 62c10 10 42 10 52 0z" fill="#ffd1b3" ${O}/><path d="M50 24v44M50 24L36 66M50 24l14 42" ${O}/>`,
  "ocean-dolphin": `<path d="M22 60c10-24 34-30 50-20l10-6-2 10c4 6 2 12-4 12-12-4-26 0-38 8z" fill="#7ab6e8" ${O}/><path d="M48 40l4-10 8 8" fill="#7ab6e8" ${O}/>${eye(70, 46)}`,
  "ocean-seahorse": `<path d="M52 22c10 0 14 10 8 16l-4 4c8 6 8 20-2 26-6 4-6 10 0 12-10 2-14-8-8-14 6-6 4-14-4-16-8-2-10-12-4-20 4-4 8-8 14-8z" fill="#ffc83d" ${O}/>${eye(54, 30)}`,
  "ocean-shark": `<path d="M20 56c14-12 40-14 56-6l8-8v20l-8-6c-16 8-40 8-56 0z" fill="#9aa8b8" ${O}/><path d="M46 44l6-16 8 14" fill="#9aa8b8" ${O}/>${eye(30, 54)}<path d="M28 60l6 2 6-2" ${O} fill="none"/>`,
  "ocean-boat": `<path d="M24 58h52l-8 14H32z" fill="#e8664a" ${O}/><path d="M50 22v36" ${O}/><path d="M50 24l20 28H50z" fill="#fff" ${O}/><path d="M22 76c6-4 10-4 14 0s10 4 14 0 10-4 14 0 10 4 14 0" stroke="#168be8" stroke-width="3" fill="none"/>`,
  // Safari
  "safari-lion": `<circle cx="50" cy="52" r="24" fill="#d0832f" ${O}/><circle cx="50" cy="54" r="15" fill="#ffc83d" ${O}/>${eye(44, 51)}${eye(56, 51)}<path d="M47 58l3 3 3-3" ${O} fill="none"/>`,
  "safari-elephant": `<circle cx="50" cy="48" r="18" fill="#9aa8b8" ${O}/><ellipse cx="28" cy="48" rx="10" ry="14" fill="#b8c3cf" ${O}/><ellipse cx="72" cy="48" rx="10" ry="14" fill="#b8c3cf" ${O}/><path d="M50 58c0 10 0 16 6 18" ${O} fill="#9aa8b8"/>${eye(44, 46)}${eye(56, 46)}`,
  "safari-giraffe": `<path d="M44 76V40c0-8 4-14 10-14s8 6 8 10l-6 2v38z" fill="#ffc83d" ${O}/><circle cx="50" cy="52" r="3" fill="#c4521f"/><circle cx="52" cy="64" r="3" fill="#c4521f"/><circle cx="57" cy="44" r="2.5" fill="#c4521f"/>${eye(56, 32, 2)}<path d="M52 26v-6M58 26v-6" ${O}/>`,
  "safari-zebra": `<path d="M32 70V44c0-12 8-18 18-18s18 6 18 18v26z" fill="#fff" ${O}/><path d="M36 38h10M54 38h10M34 50h12M54 50h12M34 62h12M54 62h12" stroke="${INK}" stroke-width="4"/>${eye(44, 32)}${eye(56, 32)}`,
  "safari-hippo": `<ellipse cx="50" cy="56" rx="24" ry="18" fill="#b39ddb" ${O}/><ellipse cx="50" cy="64" rx="16" ry="9" fill="#d1c4e9" ${O}/><circle cx="44" cy="64" r="2" fill="${INK}"/><circle cx="56" cy="64" r="2" fill="${INK}"/>${eye(40, 46)}${eye(60, 46)}`,
  "safari-monkey": `<circle cx="50" cy="50" r="20" fill="#a0673a" ${O}/><circle cx="28" cy="48" r="7" fill="#d9a66b" ${O}/><circle cx="72" cy="48" r="7" fill="#d9a66b" ${O}/><ellipse cx="50" cy="56" rx="12" ry="9" fill="#d9a66b"/>${eye(44, 46)}${eye(56, 46)}<path d="M46 60c2 2 6 2 8 0" ${O} fill="none"/>`,
  "safari-rhino": `<ellipse cx="46" cy="56" rx="24" ry="16" fill="#9aa8b8" ${O}/><path d="M66 50l12-12-2 16z" fill="#fff" ${O}/>${eye(56, 50)}<path d="M34 72v6M54 72v6" ${O}/>`,
  "safari-cheetah": `<circle cx="50" cy="52" r="20" fill="#ffc83d" ${O}/><circle cx="40" cy="62" r="2.5" fill="${INK}"/><circle cx="62" cy="40" r="2.5" fill="${INK}"/><circle cx="64" cy="58" r="2.5" fill="${INK}"/><circle cx="38" cy="40" r="2.5" fill="${INK}"/>${eye(44, 50)}${eye(56, 50)}<path d="M44 52l-2 10M56 52l2 10" stroke="${INK}" stroke-width="2"/>`,
  "safari-parrot": `<ellipse cx="50" cy="54" rx="14" ry="20" fill="#e8664a" ${O}/><circle cx="50" cy="36" r="11" fill="#e8664a" ${O}/><path d="M58 36l8 4-8 4z" fill="#ffc83d" ${O}/><path d="M40 56c6 10 14 12 20 6" fill="#168be8" ${O}/>${eye(52, 34)}`,
  "safari-tree": `<path d="M47 76V48h6v28z" fill="#a0673a" ${O}/><ellipse cx="50" cy="40" rx="28" ry="12" fill="#43b66a" ${O}/>`,
  "safari-tent": `<path d="M22 72L50 28l28 44z" fill="#ff8755" ${O}/><path d="M50 28v44M42 72l8-14 8 14" ${O} fill="#c4521f"/>`,
  "safari-sun": `<circle cx="50" cy="50" r="16" fill="#ffc83d" ${O}/><path d="M50 22v8M50 70v8M22 50h8M70 50h8M30 30l6 6M64 64l6 6M30 70l6-6M64 36l6-6" ${O}/>${eye(45, 48)}${eye(55, 48)}`,
  // Space
  "space-rocket": `<path d="M50 20c12 10 14 28 8 44H42c-6-16-4-34 8-44z" fill="#fff" ${O}/><circle cx="50" cy="40" r="6" fill="#7cc0f7" ${O}/><path d="M42 56l-8 12h10M58 56l8 12H56" fill="#e8664a" ${O}/><path d="M46 66l4 12 4-12" fill="#ffc83d" ${O}/>`,
  "space-moon": `<path d="M62 24a28 28 0 1 0 6 46A22 22 0 0 1 62 24z" fill="#ffe7a8" ${O}/>${eye(46, 46)}<path d="M42 56c4 3 8 3 10 0" ${O} fill="none"/>`,
  "space-planet": `<circle cx="50" cy="50" r="18" fill="#ff8755" ${O}/><ellipse cx="50" cy="50" rx="32" ry="9" fill="none" stroke="#ffc83d" stroke-width="4"/>`,
  "space-star": `<path d="M50 20l9 19 21 3-15 14 4 21-19-10-19 10 4-21-15-14 21-3z" fill="#ffc83d" ${O}/>${eye(45, 46)}${eye(55, 46)}`,
  "space-comet": `<circle cx="64" cy="38" r="12" fill="#ffc83d" ${O}/><path d="M54 46L22 74M58 50L32 78M50 42L20 62" stroke="#ff8755" stroke-width="4" stroke-linecap="round"/>`,
  "space-astronaut": `<circle cx="50" cy="40" r="16" fill="#fff" ${O}/><rect x="40" y="34" width="20" height="12" rx="6" fill="#7cc0f7" ${O}/><path d="M36 56h28v20H36z" fill="#fff" ${O}/>`,
  "space-alien": `<ellipse cx="50" cy="52" rx="18" ry="22" fill="#8fd36a" ${O}/><ellipse cx="42" cy="48" rx="5" ry="7" fill="${INK}"/><ellipse cx="58" cy="48" rx="5" ry="7" fill="${INK}"/><path d="M42 30l-6-8M58 30l6-8" ${O}/><path d="M44 64c4 3 8 3 12 0" ${O} fill="none"/>`,
  "space-ufo": `<ellipse cx="50" cy="56" rx="30" ry="9" fill="#9aa8b8" ${O}/><path d="M36 54c0-10 6-16 14-16s14 6 14 16" fill="#7cc0f7" ${O}/><path d="M36 70l-4 8M50 68v10M64 70l4 8" stroke="#ffc83d" stroke-width="3"/>`,
  "space-satellite": `<rect x="42" y="42" width="16" height="16" rx="3" fill="#9aa8b8" ${O}/><rect x="16" y="44" width="22" height="12" fill="#168be8" ${O}/><rect x="62" y="44" width="22" height="12" fill="#168be8" ${O}/><path d="M50 42v-10" ${O}/><circle cx="50" cy="30" r="3" fill="#e8664a"/>`,
  "space-telescope": `<path d="M26 44l40-16 6 14-40 16z" fill="#a879e8" ${O}/><path d="M48 50l-10 26M48 50l10 26" ${O}/>`,
  "space-earth": `<circle cx="50" cy="50" r="24" fill="#168be8" ${O}/><path d="M34 40c6-4 12 0 12 6s-8 6-6 12c-6 0-10-10-6-18zM56 32c6 2 10 8 8 14-6-2-10-6-8-14zM56 62c6-4 12 0 10 6-4 2-8 0-10-6z" fill="#43b66a"/>`,
  "space-meteor": `<circle cx="56" cy="54" r="14" fill="#a0673a" ${O}/><circle cx="52" cy="50" r="3" fill="#7a4e2a"/><circle cx="62" cy="58" r="2.5" fill="#7a4e2a"/><path d="M44 44L24 26M48 40L36 22M42 50L22 40" stroke="#ff8755" stroke-width="4" stroke-linecap="round"/>`,
};

/** @param {string} id */
export const stickerAlbum = (id) => id.split("-")[0];

/**
 * A sticker's SVG markup (without the outer <svg>), or "" if unknown.
 * @param {string} id
 */
export function stickerSvg(id) {
  const art = ART[id];
  if (!art) return "";
  const bg = BG[stickerAlbum(id)] || "#fff5e3";
  return `<circle cx="50" cy="50" r="47" fill="#ffffff" stroke="#d8d2c4" stroke-width="2"/><circle cx="50" cy="50" r="41" fill="${bg}"/>${art}`;
}

/** The empty place for a sticker not collected yet: a dashed circle and a question mark. */
export const missingStickerSvg = () =>
  `<circle cx="50" cy="50" r="44" fill="none" stroke="#b9b1a0" stroke-width="3" stroke-dasharray="7 6"/><text x="50" y="62" text-anchor="middle" font-size="34" font-weight="800" fill="#b9b1a0" font-family="sans-serif">?</text>`;
