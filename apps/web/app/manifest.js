import { colors } from "@trailbuddies/tokens";

export default function manifest() {
  return {
    id: "/",
    name: "Trailbuddies",
    short_name: "Trailbuddies",
    description: "Learning trails with a buddy by your side. Works offline.",
    start_url: "/play",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: colors.cream,
    theme_color: colors.primary.deep,
    categories: ["education", "kids"],
    icons: [
      // CMS-16: the app icon staff publish in /admin, made in each size by the API; until one
      // is published the API sends the built-in icons in /icons.
      { src: "/api/content/brand/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/api/content/brand/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/api/content/brand/icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
