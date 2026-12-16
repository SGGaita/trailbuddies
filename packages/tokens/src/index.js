/**
 * Design tokens for every Trailbuddies client. No React or MUI imports here,
 * so the same values feed the MUI theme (web) and React Native Paper (mobile).
 * Colours follow the Trailbuddies brand identity (ACC-08): Playful Purple for actions and rewards,
 * Adventure Blue, Sunshine Yellow, Jungle Green for progress, Coral Orange, on Warm Cream with
 * Deep Navy text and Soft Lavender labels.
 */

/** @typedef {{ main: string, deep?: string, soft?: string }} Swatch */

/** The brand palette exactly as the brand sheet gives it. */
export const brand = {
  adventureBlue: "#168be8",
  sunshineYellow: "#ffc83d",
  jungleGreen: "#43b66a",
  coralOrange: "#ff8755",
  playfulPurple: "#a879e8",
  softLavender: "#c7a4f5",
  warmCream: "#fff5e3",
  deepNavy: "#173b64",
  white: "#ffffff",
};

/**
 * Working colours. `main` is the brand colour; `deep` is a darker shade that white text can sit
 * on, and that reads as text on cream and on every `soft` tint (WCAG AA, 4.5:1); `soft` is a pale
 * tint for backgrounds.
 */
export const colors = {
  /** Actions: buttons, links, selection, focus (Playful Purple). */
  primary: { main: brand.playfulPurple, deep: "#7a4fc4", soft: "#f1e8fd" },
  sky: { main: brand.adventureBlue, deep: "#0e66b8", soft: "#e3f1fd" },
  sun: { main: brand.sunshineYellow, deep: "#e0a21b", soft: "#fff3cf" },
  /** Progress, done and success. */
  leaf: { main: brand.jungleGreen, deep: "#27804a", soft: "#e3f5ea" },
  coral: { main: brand.coralOrange, deep: "#c4521f", soft: "#ffebe1" },
  berry: { main: brand.playfulPurple, deep: "#7a4fc4", soft: "#f1e8fd" },
  lavender: brand.softLavender,
  ink: brand.deepNavy,
  cream: brand.warmCream,
  sand: "#f8ead2",
  card: brand.white,
  line: "#eadcc4",
  muted: "#5a6b85",
  warn: { main: "#a85d12", soft: "#fdeedd" },
  bad: { main: "#b3261e", soft: "#fbe9e7" },
  /** Bright celebration green (badge screen). White text only on `main` and darker. */
  cheer: { bright: "#58cc02", main: "#46a302", deep: "#2f7d0a" },
  /** Night colours, from Deep Navy (night mode comes later in ACC-08). */
  night: { bg: "#0f2440", raised: brand.deepNavy, fg: "#f2f6fb", muted: "#a9b8cc" },
};

/** Avatar colours for learner profiles. */
/** Each buddy's own colour, as on the brand sheet's name pills. */
export const buddyColors = {
  zip: { main: brand.adventureBlue, deep: "#0e66b8", soft: "#e3f1fd" },
  tumi: { main: brand.playfulPurple, deep: "#7a4fc4", soft: "#f1e8fd" },
  jumbo: { main: brand.jungleGreen, deep: "#27804a", soft: "#e3f5ea" },
  kiki: { main: brand.coralOrange, deep: "#c4521f", soft: "#ffebe1" },
};

export const avatarColors = {
  coral: "#c4521f",
  sky: "#1278d0",
  leaf: "#27804a",
  berry: "#7a4fc4",
  sun: "#e0a21b",
  night: brand.deepNavy,
};

export const fonts = {
  /** Big titles (h1-h3), like the brand sheet's rounded headings. */
  hero: '"Fredoka", "Baloo 2", "Trebuchet MS", "Arial Rounded MT Bold", sans-serif',
  display: '"Baloo 2", "Trebuchet MS", "Arial Rounded MT Bold", sans-serif',
  body: '"Nunito", "Segoe UI", system-ui, sans-serif',
  mono: '"DM Mono", ui-monospace, Menlo, monospace',
};

export const radii = { sm: 12, md: 18, lg: 22, xl: 28, pill: 999 };

/** Spacing unit in px (MUI multiplies this). */
export const spacingUnit = 8;

/**
 * Screen-width breakpoints (development plan §3.4).
 * phone: below sm · tablet: sm to below lg · desktop: lg and up.
 */
export const breakpoints = { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536 };

/** Minimum touch target in px; children under 6 on a phone get the larger size. */
export const touch = { min: 48, young: 64 };

/**
 * Which layout a width gets.
 * @param {number} width CSS pixels
 * @returns {"phone" | "tablet" | "desktop"}
 */
export function deviceForWidth(width) {
  if (width < breakpoints.sm) return "phone";
  if (width < breakpoints.lg) return "tablet";
  return "desktop";
}

/** Background fills for subject islands on the map. */
export const subjectFills = {
  numbers: "#d6ecf8",
  language: "#fde6df",
  animals: "#e2f3e8",
  colours: "#f7e3ec",
  shapes: "#fff1c7",
  time: "#fff1cd",
  space: "#e9e5fb",
  feelings: "#f8e4ef",
  weather: "#ddf4ed",
  plants: "#e4f4d8",
  opposites: "#fdeccf",
  transport: "#e3ecf9",
  sports: "#e2f3e8",
  body: "#fbe5d8",
  positions: "#f3e8d6",
  directions: "#e6f0f2",
  family: "#fde6df",
};

/**
 * ACC-08: a colour with transparency, for shadows, scrims and glows.
 * @param {string} hex `#rgb` or `#rrggbb`
 * @param {number} a 0–1
 */
export function alpha(hex, a) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * ACC-08: what a colour is for, so every screen uses the same one for the same job (and night
 * mode can swap them in one place). Screens use these and `colors`, never raw values.
 */
export const roles = {
  /** Cards, sheets, inputs, tiles: the raised white surface. */
  surface: brand.white,
  /** Text and icons on a filled colour (buttons, badges, chips). */
  onAccent: brand.white,
  /** Soft paper for headers and trays above the cream background. */
  paper: "#fffaf0",
  /** Lighter paper for floating labels and the profile cards. */
  paperLight: "#fffdf6",
  /** Shadows and the dark scrim behind toasts (a deep green-black that reads warm on cream). */
  shadow: "#263322",
  /** Neutral shading inside illustrations and tiles. */
  shade: "#000000",
  /** Celebrations (badge pop-up backdrop). */
  celebrate: "#5d3b98",
  /** Hover on a celebrate or primary fill. */
  primaryHover: "#6440a8",
  /** Hover on a soft lavender fill. */
  lavenderHover: "#e6d6fb",
  /** Dark hover on the badge wall's projector buttons. */
  projectorHover: "#333845",
  /** Dark text on a sun-soft chip. */
  onSun: "#7a5200",
  /** Text on fills that stay dark in both themes: avatars, captions, scrims. */
  onDark: brand.white,
  /** Dashed guides on printouts. */
  guide: "#c9c2b4",
  success: colors.leaf.deep,
  warning: colors.warn.main,
  danger: colors.bad.main,
};

/**
 * ACC-08: illustration colours (games, map, art drawn in code). Listed here so the whole
 * palette lives in one place; screens never use them for buttons, text or controls.
 */
export const art = {
  /** FAM-02 picture-password pictures. */
  pictures: {
    red: "#e53935",
    blush: "#ff8a80",
    pink: "#ec407a",
    green: "#43a047",
    brown: "#6d4c41",
    darkBrown: "#5d4037",
    tan: "#a1887f",
    ink: "#212121",
    yellow: "#fdd835",
    gold: "#f9a825",
    amber: "#ffc107",
    amberLight: "#ffca28",
    lemon: "#ffeb3b",
    orange: "#ff9800",
    orangeLight: "#ffa726",
    rust: "#d84315",
    blue: "#0288d1",
    skyBlue: "#29b6f6",
    indigo: "#3949ab",
    indigoLight: "#5c6bc0",
    white: brand.white,
  },
  /** Badge rings and the bronze trophy. */
  metals: { bronze: "#c98a4b", silver: "#b8c2cc", trophy: "#b0702f" },
  /** Coin faces when not yet earned, and the gold rim. */
  coins: { empty: "#eadfc4", emptyRim: "#d8cba8", rim: "#c98c06" },
  /** The world map: path, labels and the meadow. */
  map: { path: "#f9e6b8", pathEdge: "#9a733c", label: "#fffbee", labelLine: "#dbc99d", labelInk: "#5e5743", labelTitle: "#173b64", meadow: "#e5e8b5" },
  /** Islands without a picture. */
  island: "#f5ebd3",
  /** Profile cards: border and glow mixed with the learner's colour. */
  profile: { border: "#eadfc4", glow: "#fff4d9" },
  /** Wooden shelves and frames (order board, shape hunt window). */
  wood: { light: "#d9a66b", dark: "#b07a43", frame: "#a4563a" },
  /** Shape hunt window and its outlines. */
  window: { glass: "#afe5f6", bar: "#f3fcff", outline: "#24396b", found: "#6735b5" },
  /** The maze garden. */
  maze: { hedgeDark: "#3f8f24", hedge: "#6cc23a", leaf: "#a6e05e", grass: "#a8dc55", sand: "#f6e4b5", petal: "#ffb3c8" },
  /** Tangram tray pieces. */
  tangram: {
    circle: "#8ecae6",
    square: "#f4a261",
    triangle: "#e63946",
    rectangle: "#43aa3b",
    oval: "#ffb703",
    star: "#ffd60a",
    heart: "#ff8fab",
    outline: "#264653",
    hint: "#9a8f7a",
  },
  /** Planets and the sun. */
  space: { ring: "#bfa25a", land: "#3aa35a", band: "#b87a45", sunCore: "#ffe066", sunEdge: "#f8961e", sunGlow: "#ffd60a" },
  /** Dress-for-the-weather skies. */
  sky: {
    sunny: ["#ffe58a", "#fff7d6"],
    rainy: ["#9fb4c7", "#e3ecf3"],
    cold: ["#cfe8ff", "#f4fbff"],
  },
  /** Clock face centre. */
  clock: { hub: "#7c3a10", cap: "#f5c842" },
  /** The jigsaw board behind an emoji picture. */
  jigsaw: "#fdf3d3",
  /** Warm drop shadows on cream and parchment (buddies, map labels, profile cards). */
  shadows: {
    gold: "#ac8730",
    earth: "#564a3b",
    dusk: "#302c38",
    olive: "#71613a",
    moss: "#5e5822",
    path: "#a68042",
    deep: "#4d4719",
    parchment: "#6f6132",
  },
  /** Sunlit fades over the trail pictures (buddy picker, map). */
  fade: { top: "#fff9e3", mid: "#fff5d7", end: "#fff4d1", mapTop: "#fff8df", mapEnd: "#fffae3" },
  /** Class progress: secure, getting there, needs help. */
  progress: { secure: "#bfe6cc", getting: "#fdf0c4", help: "#f8d3c8" },
};

/**
 * Mix two colours.
 * @param {string} a `#rrggbb`
 * @param {string} b `#rrggbb`
 * @param {number} t 0 gives `a`, 1 gives `b`
 */
export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

const NIGHT_BG = "#0f2440";
/** A dark tint of a colour for night backgrounds (the night `soft`). */
const nightSoft = (hex) => mix(hex, NIGHT_BG, 0.74);
/** A light shade of a colour that reads as text on every night surface (the night `deep`). */
const nightDeep = (hex) => mix(hex, "#ffffff", 0.42);
const nightSwatch = (s) => ({ main: s.main, deep: nightDeep(s.main), soft: nightSoft(s.main) });

/**
 * ACC-08 night mode: the Deep Navy theme. Only the colours that change are listed; art,
 * avatars and fonts stay the same. Text on a filled colour (`roles.onAccent`) turns navy,
 * because night fills are lighter.
 */
export const night = {
  colors: {
    primary: nightSwatch(colors.primary),
    sky: nightSwatch(colors.sky),
    sun: { main: colors.sun.main, deep: "#ffd56e", soft: mix(colors.sun.main, NIGHT_BG, 0.79) },
    leaf: nightSwatch(colors.leaf),
    coral: nightSwatch(colors.coral),
    berry: nightSwatch(colors.berry),
    lavender: "#4b3a7a",
    ink: brand.warmCream,
    cream: NIGHT_BG,
    sand: "#1f4673",
    card: brand.deepNavy,
    line: "#335a8a",
    muted: "#b3c1d6",
    warn: { main: "#f2b26e", soft: nightSoft("#a85d12") },
    bad: { main: "#ff9a90", soft: nightSoft("#b3261e") },
    cheer: { bright: "#58cc02", main: "#7ed957", deep: "#9be37a" },
  },
  buddyColors: Object.fromEntries(Object.entries(buddyColors).map(([k, s]) => [k, nightSwatch(s)])),
  subjectFills: Object.fromEntries(Object.entries(subjectFills).map(([k, v]) => [k, mix(v, NIGHT_BG, 0.78)])),
  /** Deep Navy avatars would vanish on a navy card, so they lighten. */
  avatarColors: { ...avatarColors, sun: "#9a6a00", night: "#3f6496" },
  roles: {
    surface: brand.deepNavy,
    onAccent: NIGHT_BG,
    paper: "#1a4170",
    paperLight: "#1d4778",
    shadow: "#000000",
    celebrate: "#b48cf0",
    primaryHover: "#d9c2fb",
    lavenderHover: "#5a4890",
    projectorHover: "#333845",
    onSun: "#ffd56e",
    onDark: brand.white,
    guide: "#5f7da3",
    success: nightDeep(colors.leaf.main),
    warning: "#f2b26e",
    danger: "#ff9a90",
  },
};

/** The colour groups that change between light and night. */
export const THEMED = ["colors", "buddyColors", "subjectFills", "avatarColors", "roles"];
const light = { colors, buddyColors, subjectFills, avatarColors, roles };

/**
 * Flatten a theme into CSS custom properties, e.g. `--tb-colors-primary-deep`.
 * @param {"light" | "night"} mode
 * @returns {Record<string, string>}
 */
export function themeVars(mode = "light") {
  const out = {};
  const walk = (base, over, path) => {
    for (const [k, v] of Object.entries(base)) {
      const name = `${path}-${k}`;
      const o = over && typeof over === "object" ? over[k] : undefined;
      if (v && typeof v === "object" && !Array.isArray(v)) walk(v, o, name);
      else if (typeof v === "string") out[`--tb${name}`] = mode === "night" && typeof o === "string" ? o : v;
    }
  };
  for (const g of THEMED) walk(light[g], mode === "night" ? night[g] : undefined, `-${g}`);
  return out;
}
