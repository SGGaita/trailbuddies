"use client";
import { createTheme } from "@mui/material/styles";
import { brand, breakpoints, colors, fonts, night, radii, roles } from "@trailbuddies/tokens";
import { colors as themed } from "@/lib/tokens";

// Font families come from next/font CSS variables (see app/layout.js), with the token stacks as fallback.
const display = `var(--font-display), ${fonts.display}`;
const hero = `var(--font-hero), ${fonts.hero}`;
const body = `var(--font-body), ${fonts.body}`;

/** MUI palette for one scheme, from the raw token values (MUI needs real hex to work out shades). */
function palette(c, r) {
  return {
    background: { default: c.cream, paper: c.card },
    text: { primary: c.ink, secondary: c.muted },
    divider: c.line,
    // Playful Purple; buttons use its deeper shade (light) or lighter shade (night) so the text passes WCAG AA.
    primary: { main: c.primary.deep, light: c.primary.main, dark: r.primaryHover, contrastText: r.onAccent },
    secondary: { main: c.sun.main, dark: c.sun.deep, contrastText: brand.deepNavy },
    success: { main: c.leaf.deep, light: c.leaf.main, contrastText: r.onAccent },
    info: { main: c.sky.deep, contrastText: r.onAccent },
    warning: { main: c.warn.main, contrastText: r.onAccent },
    error: { main: c.bad.main, contrastText: r.onAccent },
    sand: { main: c.sand, contrastText: c.ink },
  };
}

/**
 * The Trailbuddies brand theme (ACC-08), light and night. Night mode is Deep Navy. The scheme sits on
 * <html data-theme="light|dark">, which also switches the token CSS variables (lib/tokens.js).
 */
const theme = createTheme({
  cssVariables: { colorSchemeSelector: "data-theme" },
  colorSchemes: {
    light: { palette: palette(colors, roles) },
    dark: { palette: palette({ ...colors, ...night.colors }, { ...roles, ...night.roles }) },
  },
  breakpoints: { values: breakpoints },
  // Keep MUI's 4px base: numeric sx radii are multiplied by this (borderRadius: 7.5 -> 30px).
  // A larger base turns cards into pills. See CLAUDE.md "Shapes and corners".
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: body,
    fontWeightBold: 800,
    h1: { fontFamily: hero, fontWeight: 700, lineHeight: 1.05 },
    h2: { fontFamily: hero, fontWeight: 700, lineHeight: 1.05 },
    h3: { fontFamily: hero, fontWeight: 700, lineHeight: 1.1 },
    h4: { fontFamily: display, fontWeight: 800, lineHeight: 1.15 },
    h5: { fontFamily: display, fontWeight: 800 },
    h6: { fontFamily: display, fontWeight: 800 },
    button: { textTransform: "none", fontWeight: 800 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 16, minHeight: 48, paddingInline: 20, fontSize: "1rem" },
        // Prototype `.btn.ghost`: a solid 2px outline in the action colour, not MUI's faded one.
        outlinedPrimary: {
          borderWidth: 2,
          borderColor: themed.primary.deep,
          "&:hover": { borderWidth: 2, borderColor: themed.primary.deep, backgroundColor: themed.primary.soft },
        },
      },
    },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: { root: { borderRadius: radii.md, borderColor: themed.line } },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 800 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: radii.lg } } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 14 } } },
    MuiSnackbarContent: { styleOverrides: { root: { borderRadius: 14 } } },
    MuiToggleButtonGroup: { styleOverrides: { root: { borderRadius: 14 } } },
  },
});

export default theme;
export const displayFont = display;
export const heroFont = hero;
