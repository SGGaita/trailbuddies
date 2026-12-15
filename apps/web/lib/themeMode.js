/**
 * ACC-08 night mode: the device's choice of Light, Dark or Device (follows the phone or computer).
 * One choice per device, set by a grown-up in Settings; it covers the children's screens too.
 * MUI keeps it in localStorage under this key and puts `data-theme` on <html>.
 */
export const THEME_STORAGE_KEY = "tb-theme";

/** @typedef {"light" | "dark" | "system"} ThemeMode */
export const THEME_MODES = /** @type {ThemeMode[]} */ (["light", "dark", "system"]);
