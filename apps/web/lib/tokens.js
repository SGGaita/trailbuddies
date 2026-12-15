/**
 * ACC-08: the tokens screens use. Same names as `@trailbuddies/tokens`, but the colours that
 * change in night mode (`colors`, `roles`, `buddyColors`, `subjectFills`, `avatarColors`) are CSS variables
 * (`var(--tb-colors-cream)`), so one attribute on <html> switches the whole app. The variables
 * are written by `app/layout.js` from `themeVars()`.
 *
 * Use the raw package only where a real hex is needed: the MUI palette, a canvas, the web
 * manifest, or contrast maths.
 */
import * as raw from "@trailbuddies/tokens";

export {
  art,
  brand,
  breakpoints,
  deviceForWidth,
  fonts,
  mix,
  night,
  radii,
  spacingUnit,
  themeVars,
  touch,
  THEMED,
} from "@trailbuddies/tokens";

/** Replace every colour in a group with its CSS variable. */
function asVars(group, path) {
  const out = Array.isArray(group) ? [] : {};
  for (const [k, v] of Object.entries(group)) {
    const name = `${path}-${k}`;
    out[k] = typeof v === "string" ? `var(--tb${name})` : asVars(v, name);
  }
  return out;
}

export const colors = asVars(raw.colors, "-colors");
export const roles = asVars(raw.roles, "-roles");
export const buddyColors = asVars(raw.buddyColors, "-buddyColors");
export const subjectFills = asVars(raw.subjectFills, "-subjectFills");
export const avatarColors = asVars(raw.avatarColors, "-avatarColors");

/**
 * A colour with transparency. Works on a hex token and on a themed CSS variable.
 * @param {string} c `#rrggbb` or `var(--tb-…)`
 * @param {number} a 0–1
 */
export function alpha(c, a) {
  if (c.startsWith("var(")) return `color-mix(in srgb, ${c} ${Math.round(a * 1000) / 10}%, transparent)`;
  return raw.alpha(c, a);
}

/** The CSS that defines every themed variable: light on :root, night under `[data-theme="dark"]`. */
export function themeCss() {
  const decl = (vars) => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(";");
  return `:root{${decl(raw.themeVars("light"))}}:root[data-theme="dark"]{${decl(raw.themeVars("night"))};color-scheme:dark}`;
}
