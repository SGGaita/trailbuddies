// Trailbuddies' illustrated portraits and the app's outfit and island artwork.
export const BUDDY_ART = "/buddy-picker";

/** Buddies drawn at this size (CSS px) or smaller use the 320 px picture (sharp at 2x screens). */
export const BUDDY_SMALL_MAX = 140;

/**
 * The portrait for a buddy at a size: a 320 px picture (~30 KB) for the many small buddies, the
 * full 660 px one (~100 KB) only for big ones such as Meet the buddies.
 * @param {string} id @param {number} [size] CSS px
 */
export const buddySrc = (id, size = 0) =>
  `${BUDDY_ART}/${id}${size && size <= BUDDY_SMALL_MAX ? "-sm" : ""}.webp`;

export const BUDDIES = {
  zip: {
    name: "Zip",
    kind: "robot",
    line: "Beep boop! I love counting!",
    color: "#3fa6dc",
  },
  tumi: {
    name: "Tumi",
    kind: "owl",
    line: "Hoo! Let’s look closer!",
    color: "#b9814f",
  },
  jumbo: {
    name: "Jumbo",
    kind: "elephant",
    line: "Hello! I never forget a word.",
    color: "#8e9cab",
  },
  kiki: {
    name: "Kiki",
    kind: "turtle",
    line: "Slow and steady, we’ll get there!",
    color: "#2f9e5b",
  },
};
export const OUTFITS = {
  sunhat: {
    name: "Sun hat",
    slot: "hat",
    price: 20,
    svg: (b) =>
      `<ellipse cx="100" cy="${b.hatY + 4}" rx="${b.headW * 0.62}" ry="12" fill="#e9c46a" stroke="#b08a2c" stroke-width="3"/><path d="M${100 - b.headW * 0.32} ${b.hatY + 2} q${b.headW * 0.32} -44 ${b.headW * 0.64} 0z" fill="#f4d58d" stroke="#b08a2c" stroke-width="3"/><path d="M${100 - b.headW * 0.3} ${b.hatY - 4} h${b.headW * 0.6}" stroke="#e8664a" stroke-width="6"/>`,
  },
  party: {
    name: "Party hat",
    slot: "hat",
    price: 40,
    svg: (b) =>
      `<path d="M${100 - 24} ${b.hatY + 6} L100 ${b.hatY - 56} L${100 + 24} ${b.hatY + 6} Z" fill="#e8664a" stroke="#a63d26" stroke-width="3"/><path d="M${88} ${b.hatY - 20} l24 6 M${84} ${b.hatY - 4} l32 6" stroke="#ffc93c" stroke-width="5"/><circle cx="100" cy="${b.hatY - 58}" r="8" fill="#ffc93c"/>`,
  },
  explorer: {
    name: "Explorer hat",
    slot: "hat",
    price: 80,
    svg: (b) =>
      `<ellipse cx="100" cy="${b.hatY + 4}" rx="${b.headW * 0.6}" ry="11" fill="#c9b27c" stroke="#7d6a3c" stroke-width="3"/><path d="M${100 - b.headW * 0.38} ${b.hatY + 2} a${b.headW * 0.38} ${b.headW * 0.34} 0 0 1 ${b.headW * 0.76} 0z" fill="#dcc794" stroke="#7d6a3c" stroke-width="3"/><path d="M${100 - b.headW * 0.36} ${b.hatY - 6} h${b.headW * 0.72}" stroke="#2f9e5b" stroke-width="6"/>`,
  },
  crown: {
    name: "Crown",
    slot: "hat",
    price: 250,
    svg: (b) =>
      `<path d="M${100 - 34} ${b.hatY + 6} v-34 l17 16 l17 -26 l17 26 l17 -16 v34 z" fill="#ffc93c" stroke="#b07d00" stroke-width="3"/><circle cx="100" cy="${b.hatY - 10}" r="5" fill="#e8664a"/><circle cx="${100 - 20}" cy="${b.hatY - 6}" r="4" fill="#3fa6dc"/><circle cx="${100 + 20}" cy="${b.hatY - 6}" r="4" fill="#2f9e5b"/>`,
  },
  astronaut: {
    name: "Space helmet",
    slot: "hat",
    price: 150,
    svg: (b) =>
      `<circle cx="100" cy="${b.eyeY}" r="${b.headW * 0.66}" fill="rgba(190,225,250,.28)" stroke="#e8f4fb" stroke-width="7"/><path d="M${100 - b.headW * 0.36} ${b.eyeY - b.headW * 0.36} q10 -16 30 -18" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  },
  flower: {
    name: "Flower crown",
    slot: "hat",
    price: 60,
    svg: (b) =>
      [-36, -18, 0, 18, 36]
        .map(
          (dx, i) =>
            `<circle cx="${100 + dx}" cy="${b.hatY + Math.abs(dx) / 6}" r="10" fill="${["#e8664a", "#ffc93c", "#b5487a", "#ffc93c", "#e8664a"][i]}" stroke="#fff" stroke-width="3"/>`,
        )
        .join(""),
  },
  cap: {
    name: "Football cap",
    slot: "hat",
    price: 50,
    svg: (b) =>
      `<path d="M${100 - b.headW * 0.36} ${b.hatY + 6} a${b.headW * 0.36} ${b.headW * 0.3} 0 0 1 ${b.headW * 0.72} 0z" fill="#2f9e5b" stroke="#14532e" stroke-width="3"/><path d="M${100 + b.headW * 0.2} ${b.hatY + 6} h${b.headW * 0.44} q4 6 -6 8 h-${b.headW * 0.4}z" fill="#1f7a45" stroke="#14532e" stroke-width="3"/>`,
  },
  specs: {
    name: "Round glasses",
    slot: "eyes",
    price: 45,
    svg: (b) =>
      `<g fill="none" stroke="#263322" stroke-width="4"><circle cx="${100 - b.headW * 0.2}" cy="${b.eyeY}" r="15"/><circle cx="${100 + b.headW * 0.2}" cy="${b.eyeY}" r="15"/><path d="M${100 - b.headW * 0.2 + 15} ${b.eyeY} h${b.headW * 0.4 - 30}"/></g>`,
  },
  shades: {
    name: "Sunglasses",
    slot: "eyes",
    price: 70,
    svg: (b) =>
      `<g fill="#1c1f26" stroke="#1c1f26" stroke-width="3"><rect x="${100 - b.headW * 0.2 - 17}" y="${b.eyeY - 11}" width="34" height="22" rx="9"/><rect x="${100 + b.headW * 0.2 - 17}" y="${b.eyeY - 11}" width="34" height="22" rx="9"/><path d="M${100 - b.headW * 0.2 + 17} ${b.eyeY - 3} h${b.headW * 0.4 - 34}" fill="none"/></g>`,
  },
  scarf: {
    name: "Stripy scarf",
    slot: "neck",
    price: 55,
    svg: (b) =>
      `<rect x="${100 - 44}" y="${b.neckY - 8}" width="88" height="18" rx="9" fill="#e8664a" stroke="#a63d26" stroke-width="3"/><rect x="118" y="${b.neckY + 4}" width="16" height="36" rx="6" fill="#e8664a" stroke="#a63d26" stroke-width="3"/><path d="M70 ${b.neckY - 8} v18 M90 ${b.neckY - 8} v18 M110 ${b.neckY - 8} v18 M118 ${b.neckY + 20} h16" stroke="#ffc93c" stroke-width="4"/>`,
  },
  bow: {
    name: "Bow tie",
    slot: "neck",
    price: 35,
    svg: (b) =>
      `<path d="M100 ${b.neckY} l-22 -12 v24 z M100 ${b.neckY} l22 -12 v24 z" fill="#b5487a" stroke="#7d2d52" stroke-width="3"/><circle cx="100" cy="${b.neckY}" r="6" fill="#7d2d52"/>`,
  },
};

export const ISL = {
  numbers:
    '<path d="M8 74 L38 20 L58 52 L72 32 L104 74 Z" fill="#7cc0e4" stroke="#1d6b93" stroke-width="3"/><path d="M30 34 L38 20 L46 34 Z" fill="#fff"/><text x="56" y="70" font-family="Baloo 2,sans-serif" font-weight="800" font-size="22" fill="#163a4f" text-anchor="middle">123</text>',
  language:
    '<g stroke="#a63d26" stroke-width="3"><path d="M24 74 V46"/><path d="M60 74 V40"/><path d="M92 74 V50"/></g><circle cx="24" cy="38" r="16" fill="#f29a84"/><circle cx="60" cy="30" r="20" fill="#e8664a"/><circle cx="92" cy="42" r="14" fill="#f29a84"/><text x="60" y="37" font-family="Baloo 2,sans-serif" font-weight="800" font-size="16" fill="#fff" text-anchor="middle">abc</text>',
  animals:
    '<path d="M14 40 q40 -24 80 0" stroke="#1f7a45" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M54 30 V74" stroke="#7d5a32" stroke-width="7"/><circle cx="96" cy="16" r="10" fill="#ffc93c"/><path d="M16 74 q8 -16 16 0 M78 74 q10 -20 20 0" stroke="#2f9e5b" stroke-width="4" fill="none"/>',
  colours:
    '<g stroke="#2f9e5b" stroke-width="3"><path d="M26 74 V46M56 74 V38M86 74 V48"/></g><circle cx="26" cy="40" r="11" fill="#e8664a"/><circle cx="56" cy="30" r="13" fill="#ffc93c"/><circle cx="86" cy="42" r="11" fill="#b5487a"/><circle cx="40" cy="58" r="8" fill="#3fa6dc"/><circle cx="72" cy="60" r="8" fill="#2f9e5b"/>',
  shapes:
    '<rect x="12" y="40" width="30" height="34" fill="#ffc93c" stroke="#b07d00" stroke-width="3"/><path d="M48 74 L66 30 L84 74 Z" fill="#e8664a" stroke="#a63d26" stroke-width="3"/><circle cx="98" cy="58" r="15" fill="#3fa6dc" stroke="#1d6b93" stroke-width="3"/>',
  time: '<circle cx="56" cy="44" r="28" fill="#fff" stroke="#263322" stroke-width="4"/><path d="M56 44 V26 M56 44 L70 52" stroke="#263322" stroke-width="4" stroke-linecap="round"/>',
  space:
    '<circle cx="56" cy="44" r="22" fill="#b5487a"/><ellipse cx="56" cy="44" rx="38" ry="9" fill="none" stroke="#ffc93c" stroke-width="4"/><circle cx="16" cy="16" r="3" fill="#fff"/><circle cx="100" cy="24" r="3" fill="#fff"/>',
  weather:
    '<circle cx="40" cy="34" r="16" fill="#ffc93c"/><path d="M40 58 h44 a14 14 0 0 0 -6 -26 a18 18 0 0 0 -34 6 a10 10 0 0 0 -4 20z" fill="#fff" stroke="#9aa7b4" stroke-width="3"/>',
  plants:
    '<path d="M38 52 h36 l-5 22 h-26 z" fill="#d9824a" stroke="#8f4a1f" stroke-width="3"/><path d="M56 52 V24" stroke="#2f7d3f" stroke-width="4"/><path d="M56 38 c-16 -2 -22 -12 -20 -22 c12 0 20 8 20 22z" fill="#4fae5f" stroke="#2f7d3f" stroke-width="2"/><path d="M56 32 c14 -4 18 -14 16 -22 c-12 2 -18 10 -16 22z" fill="#6cc274" stroke="#2f7d3f" stroke-width="2"/><circle cx="56" cy="20" r="7" fill="#ffc93c" stroke="#b07d00" stroke-width="2"/>',
  opposites:
    '<circle cx="34" cy="42" r="22" fill="#ffc93c" stroke="#b07d00" stroke-width="3"/><circle cx="84" cy="50" r="10" fill="#7cc0e4" stroke="#1d6b93" stroke-width="3"/><path d="M60 20 V70" stroke="#263322" stroke-width="3" stroke-dasharray="5 5"/>',
  transport:
    '<rect x="16" y="26" width="80" height="38" rx="8" fill="#ffc93c" stroke="#b07d00" stroke-width="3"/><rect x="24" y="33" width="18" height="13" rx="2" fill="#e1f2fb"/><rect x="47" y="33" width="18" height="13" rx="2" fill="#e1f2fb"/><rect x="70" y="33" width="18" height="13" rx="2" fill="#e1f2fb"/><circle cx="34" cy="66" r="8" fill="#263322"/><circle cx="78" cy="66" r="8" fill="#263322"/>',
  sports:
    '<circle cx="56" cy="42" r="28" fill="#fff" stroke="#263322" stroke-width="3"/><path d="M56 30 l11 8 -4 13 h-14 l-4 -13z" fill="#263322"/><path d="M56 14 v16 M67 38 l15 -6 M63 51 l9 13 M49 51 l-9 13 M45 38 l-15 -6" stroke="#263322" stroke-width="2.5"/>',
  body:
    '<path d="M44 74 V58 c-14 -6 -18 -20 -14 -34 c3 -4 8 -2 9 2 l3 14 V14 c0 -6 8 -6 8 0 v20 V10 c0 -6 8 -6 8 0 v24 V14 c0 -6 8 -6 8 0 v24 c4 -8 12 -6 10 2 c-4 14 -8 20 -14 26 V74 z" fill="#f2c4a0" stroke="#a6643a" stroke-width="3" stroke-linejoin="round"/>',
  positions:
    '<rect x="34" y="40" width="44" height="34" fill="#d9a066" stroke="#8f5a1f" stroke-width="3"/><path d="M34 40 l-10 -12 M78 40 l10 -12" stroke="#8f5a1f" stroke-width="3"/><circle cx="56" cy="22" r="10" fill="#e8664a" stroke="#a63d26" stroke-width="3"/><path d="M56 34 v6" stroke="#263322" stroke-width="3" stroke-linecap="round"/>',
  directions:
    '<circle cx="56" cy="44" r="30" fill="#fff" stroke="#263322" stroke-width="4"/><path d="M56 18 l8 26 h-16z" fill="#e8664a"/><path d="M56 70 l8 -26 h-16z" fill="#9aa7b4"/><text x="56" y="13" font-family="Baloo 2,sans-serif" font-weight="800" font-size="12" fill="#263322" text-anchor="middle">N</text>',
  family:
    '<path d="M24 74 V42 L56 18 L88 42 V74 Z" fill="#fff1c7" stroke="#b07d00" stroke-width="3"/><path d="M56 62 s-14 -8 -14 -17 a7 7 0 0 1 14 -3 a7 7 0 0 1 14 3 c0 9 -14 17 -14 17z" fill="#e8664a"/>',
  class:
    '<rect x="20" y="36" width="72" height="38" fill="#e1f2fb" stroke="#1d6b93" stroke-width="3"/><path d="M12 38 L56 12 L100 38 Z" fill="#3fa6dc" stroke="#1d6b93" stroke-width="3"/><rect x="48" y="52" width="16" height="22" fill="#1d6b93"/><path d="M56 12 V2 h12 v6 h-12" fill="#e8664a" stroke="#a63d26" stroke-width="2"/>',
};
