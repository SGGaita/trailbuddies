import { deviceForWidth, breakpoints, colors, touch } from "./index.js";

test("widths map to phone, tablet and desktop layouts", () => {
  expect(deviceForWidth(390)).toBe("phone");
  expect(deviceForWidth(breakpoints.sm)).toBe("tablet");
  expect(deviceForWidth(1180)).toBe("tablet");
  expect(deviceForWidth(1440)).toBe("desktop");
});

test("palette and touch sizes are defined", () => {
  expect(colors.leaf.deep).toMatch(/^#[0-9a-f]{6}$/);
  expect(touch.young).toBeGreaterThan(touch.min);
});

/** WCAG contrast ratio between two #rrggbb colours. */
function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test("ACC-08: the brand palette, with readable text on it", async () => {
  const { brand } = await import("./index.js");
  expect(Object.keys(brand)).toHaveLength(9);
  expect(colors.primary.main).toBe("#a879e8");
  expect(colors.ink).toBe("#173b64");
  expect(colors.cream).toBe("#fff5e3");
  // White text on every "deep" shade, and navy text on cream and yellow, pass WCAG AA (4.5:1).
  for (const name of ["primary", "leaf", "coral", "berry", "sky"]) expect(contrast("#ffffff", colors[name].deep)).toBeGreaterThanOrEqual(4.5);
  // Navy text on a Soft Lavender section label.
  expect(contrast(colors.ink, colors.lavender)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.ink, colors.cream)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.ink, colors.sun.main)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.muted, colors.cream)).toBeGreaterThanOrEqual(4.5);
  // Blue action text on every pale tint (links and outlined buttons sit on tinted cards).
  for (const name of ["primary", "leaf", "sun", "coral", "berry"]) expect(contrast(colors.primary.deep, colors[name].soft)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.primary.deep, colors.sand)).toBeGreaterThanOrEqual(4.5);
});

test("ACC-08: alpha, roles and the illustration palette", async () => {
  const { alpha, roles, art } = await import("./index.js");
  expect(alpha("#fff", 0.5)).toBe("rgba(255,255,255,0.5)");
  expect(alpha("#263322", 0.08)).toBe("rgba(38,51,34,0.08)");
  const hex = /^#[0-9a-f]{6}$/;
  const walk = (o) => Object.values(o).flatMap((v) => (typeof v === "string" ? [v] : Array.isArray(v) ? v : walk(v)));
  for (const v of [...walk(roles), ...walk(art)]) expect(v).toMatch(hex);
  // White text on the celebrate backdrop and on a primary hover stays readable.
  expect(contrast(roles.onAccent, roles.celebrate)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(roles.onAccent, roles.primaryHover)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(roles.onSun, colors.sun.soft)).toBeGreaterThanOrEqual(4.5);
});

test("ACC-08 night mode: readable text on every night surface", async () => {
  const { night, themeVars } = await import("./index.js");
  const c = night.colors;
  const r = night.roles;
  const surfaces = { page: c.cream, card: c.card, paper: r.paper, paperLight: r.paperLight, sand: c.sand };
  const fails = [];
  const need = (fg, bg, label, min = 4.5) => {
    const v = contrast(fg, bg);
    if (v < min) fails.push(`${label} ${v.toFixed(2)}`);
  };
  for (const [s, bg] of Object.entries(surfaces)) {
    need(c.ink, bg, `ink on ${s}`);
    need(c.muted, bg, `muted on ${s}`);
    for (const n of ["primary", "sky", "leaf", "coral", "berry", "sun"]) need(c[n].deep, bg, `${n}.deep on ${s}`);
    need(c.warn.main, bg, `warn on ${s}`);
    need(c.bad.main, bg, `bad on ${s}`);
  }
  for (const n of ["primary", "sky", "leaf", "coral", "berry", "sun"]) {
    need(c.ink, c[n].soft, `ink on ${n}.soft`);
    need(c.primary.deep, c[n].soft, `primary.deep on ${n}.soft`);
    // Filled buttons and chips: navy text on the light night shades and the brand colours.
    need(r.onAccent, c[n].deep, `onAccent on ${n}.deep`);
  }
  need(c.ink, c.lavender, "ink on lavender");
  for (const [k, v] of Object.entries(night.avatarColors)) need(r.onDark, v, `onDark on avatar ${k}`, 3);
  need(night.avatarColors.night, c.card, "night avatar on a card", 1.5);
  need(r.onAccent, r.celebrate, "onAccent on celebrate");
  need(r.onAccent, r.primaryHover, "onAccent on primaryHover");
  need(r.onSun, c.sun.soft, "onSun on sun.soft");
  expect(fails).toEqual([]);
  const vars = themeVars("night");
  expect(vars["--tb-colors-cream"]).toBe(c.cream);
  expect(vars["--tb-colors-primary-deep"]).toBe(c.primary.deep);
  expect(themeVars("light")["--tb-colors-cream"]).toBe("#fff5e3");
  // Night lists only colours that exist in light.
  expect(Object.keys(vars).sort()).toEqual(Object.keys(themeVars("light")).sort());
});
