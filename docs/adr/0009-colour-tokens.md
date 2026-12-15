# ADR 0009: Colours live in tokens, enforced by lint

- Status: accepted
- Date: 2026-12-15
- Story: ACC-08 (#409)

## Context

The brand palette (#419, #420) moved the theme onto the brand colours, but about 150
colours were still typed straight into components: games, the map, teacher printouts, the badge
pop-up. They drifted from the palette, and night mode would have had to hunt them down one by one.

## Decision

- `packages/tokens` holds every colour the app uses:
  - `colors`: the palette (main / deep / soft per hue, ink, cream, line…).
  - `roles`: what a colour is for (`surface`, `onAccent`, `paper`, `paperLight`, `shadow`, `shade`,
    `celebrate`, `primaryHover`, `onSun`, `success`, `warning`, `danger`…). Night mode swaps roles.
  - `art`: illustration colours (picture passwords, maze, tangram, planets, map, wood, shadows and
    fades). Never used for buttons, text or controls.
  - `alpha(hex, a)` for shadows, scrims and glows.
- A local ESLint rule, `tb/no-raw-colour` (`apps/web/eslint-rules/no-raw-colour.mjs`), fails on hex,
  `rgb()` and `hsl()` values in `app/`, `components/` and `lib/`, and names the token to use (or
  `alpha(token, x)` for 8-digit hex). Allow-listed: the SVG art generators `lib/art.js`,
  `lib/itemArt.js` and `lib/scenes.js`.
- `/admin/style` (staff) shows every token with its text contrast, and the shared components.

## Consequences

- A new colour means a token first; contrast tests in `packages/tokens` cover text on it.
- Night mode (next step of ACC-08) changes `roles` and the MUI theme, not screens.
- The art generators still carry raw colours; they draw pictures, and moving each stroke into
  tokens would add nothing a reviewer could check.
