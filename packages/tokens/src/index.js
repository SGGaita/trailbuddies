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
