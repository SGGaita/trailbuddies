// CMS-16: the app icon staff publish in /admin, made in each size by the API. Served from
// the web app so the browser never sees an API error: when the API is unreachable or no
// icon is published, the built-in icon in /icons is sent instead.
import { NextResponse } from "next/server";

const FALLBACK = {
  32: "/icons/favicon-32.png",
  48: "/icons/favicon-48.png",
  180: "/icons/apple-touch-icon.png",
  192: "/icons/icon-192.png",
  512: "/icons/icon-512.png",
  "maskable-512": "/icons/icon-maskable-512.png",
};

export const dynamic = "force-dynamic";

/** @param {Request} req @param {{ params: Promise<{ size: string }> }} ctx */
export async function GET(req, { params }) {
  const { size } = await params;
  const origin = new URL(req.url).origin;
  if (!FALLBACK[size]) return new NextResponse(null, { status: 404 });
  try {
    // The API answers with a short-lived link to the stored icon (or to the built-in one), so
    // follow it here on the server: the browser only ever sees this address.
    const r = await fetch(`${origin}/api/content/brand/icon/${size}`, { redirect: "follow", cache: "no-store" });
    if (r.ok && (r.headers.get("content-type") || "").startsWith("image/")) {
      return new NextResponse(r.body, {
        headers: { "Content-Type": r.headers.get("content-type") || "image/png", "Cache-Control": "public, max-age=600" },
      });
    }
  } catch {
    /* API unreachable: the built-in icon below */
  }
  return NextResponse.redirect(new URL(FALLBACK[size], origin), { status: 307, headers: { "Cache-Control": "public, max-age=600" } });
}
