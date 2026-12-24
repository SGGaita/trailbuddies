import nextVitals from "eslint-config-next/core-web-vitals";
import tb from "./eslint-rules/no-raw-colour.mjs";

const config = [
  { ignores: [".next/**", "e2e/screenshots/**", "playwright-report/**", "test-results/**"] },
  ...nextVitals,
  {
    // ACC-08: colours come from @trailbuddies/tokens. Art generators that build SVG strings
    // (lib/art.js, lib/itemArt.js, lib/scenes.js, lib/roomArt.js, lib/stickerArt.js, lib/lookArt.js) keep their illustration colours.
    files: ["app/**/*.js", "components/**/*.js", "lib/**/*.js"],
    ignores: ["lib/art.js", "lib/itemArt.js", "lib/scenes.js", "lib/roomArt.js", "lib/stickerArt.js", "lib/lookArt.js", "**/*.test.js"],
    plugins: { tb },
    rules: { "tb/no-raw-colour": "error" },
  },
];

export default config;
