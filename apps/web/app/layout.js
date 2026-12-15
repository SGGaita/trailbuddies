import localFont from "next/font/local";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import { colors, night } from "@trailbuddies/tokens";
import { themeCss } from "@/lib/tokens";
import { THEME_STORAGE_KEY } from "@/lib/themeMode";
import Providers from "@/components/Providers";
import RegisterSW from "@/components/RegisterSW";
import "./globals.css";

// Fonts are bundled (Fredoka, Baloo 2 + Nunito, SIL Open Font License) so the app works offline.
// Fredoka: big titles; Baloo 2: smaller headings, buttons, numbers; Nunito: text (ACC-08).
const hero = localFont({
  src: [
    { path: "./fonts/fredoka-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-hero",
  display: "swap",
});
const display = localFont({
  src: [
    { path: "./fonts/baloo-2-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/baloo-2-latin-800-normal.woff2", weight: "800" },
  ],
  variable: "--font-display",
  display: "swap",
});
const body = localFont({
  src: [
    { path: "./fonts/nunito-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/nunito-latin-800-normal.woff2", weight: "800" },
  ],
  variable: "--font-body",
  display: "swap",
});

export const metadata = {
  title: "Trailbuddies",
  description:
    "Learning trails with a buddy by your side. For children from 3, and anyone who wants to keep learning.",
  applicationName: "Trailbuddies",
  appleWebApp: { capable: true, title: "Trailbuddies", statusBarStyle: "default" },
  icons: {
    // CMS-16: the app icon published in /admin (served by app/brand-icon, which falls back to the built-in ones).
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/brand-icon/32", sizes: "32x32", type: "image/png" },
      { url: "/brand-icon/48", sizes: "48x48", type: "image/png" },
      { url: "/brand-icon/192", sizes: "192x192", type: "image/png" },
    ],
    apple: "/brand-icon/180",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.cream },
    { media: "(prefers-color-scheme: dark)", color: night.colors.cream },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${hero.variable} ${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* ACC-08: every themed colour as a CSS variable, light and night (lib/tokens.js). */}
        <style dangerouslySetInnerHTML={{ __html: themeCss() }} />
      </head>
      <body>
        <InitColorSchemeScript attribute="data-theme" modeStorageKey={THEME_STORAGE_KEY} defaultMode="light" />
        <AppRouterCacheProvider>
          <Providers>{children}</Providers>
        </AppRouterCacheProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
