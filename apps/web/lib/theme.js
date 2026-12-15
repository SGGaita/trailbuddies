"use client";
import { createTheme } from "@mui/material/styles";
import { breakpoints, colors, fonts, radii, roles } from "@trailbuddies/tokens";

// Font families come from next/font CSS variables (see app/layout.js), with the token stacks as fallback.
const display = `var(--font-display), ${fonts.display}`;
const hero = `var(--font-hero), ${fonts.hero}`;
const body = `var(--font-body), ${fonts.body}`;

/**
 * The Trailbuddies brand theme (ACC-08). Light only for now: the child app keeps its own look in every
 * system theme; the older-learner dark look arrives with the Explorer theme (Phase 4).
 */
const theme = createTheme({
  cssVariables: true,
  breakpoints: { values: breakpoints },
  palette: {
    mode: "light",
    background: { default: colors.cream, paper: colors.card },
    text: { primary: colors.ink, secondary: colors.muted },
    divider: colors.line,
    // Playful Purple; buttons use its deeper shade so white text passes WCAG AA.
    primary: { main: colors.primary.deep, light: colors.primary.main, dark: roles.primaryHover, contrastText: roles.onAccent },
    secondary: { main: colors.sun.main, dark: colors.sun.deep, contrastText: colors.ink },
    success: { main: colors.leaf.deep, light: colors.leaf.main },
    info: { main: colors.sky.deep },
    warning: { main: colors.warn.main },
    error: { main: colors.bad.main },
    sand: { main: colors.sand },
  },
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
          borderColor: colors.primary.deep,
          "&:hover": { borderWidth: 2, borderColor: colors.primary.deep, backgroundColor: colors.primary.soft },
        },
      },
    },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: { root: { borderRadius: radii.md, borderColor: colors.line } },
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
