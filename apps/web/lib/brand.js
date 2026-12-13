"use client";
import { useSyncExternalStore } from "react";
import { UPLOADS_BASE } from "@trailbuddies/content";
import { api } from "./account";
import { CHANNEL, contentStore } from "./packs";
import { useFamily } from "./store";

/**
 * CMS-16: the brand pictures staff publish in /admin (logo, wordmark, app icon, splash art and
 * navigation icons). They're downloaded and kept on the device, so they show offline; each slot
 * without one uses the built-in look. Like packs, a new publish shows on the next launch.
 */
let urls = /** @type {Record<string, string>} */ ({});
const subs = new Set();
const subscribe = (f) => (subs.add(f), () => subs.delete(f));
const get = () => urls;

/** The published picture for a slot ("logo", "icon", "learner.games"…), or null for built-in. */
export function useBrandImage(slot) {
  return useSyncExternalStore(subscribe, () => get()[slot] || null, () => null);
}

/** Use the brand pictures kept on this device (called at launch, before the splash ends). */
export async function installBrand() {
  try {
    const db = contentStore();
    const doc = (await db.meta.get("brand"))?.value?.doc?.brand || {};
    const next = {};
    for (const [slot, v] of Object.entries(doc)) {
      const row = v?.asset && (await db.brand.get(v.asset));
      if (row?.blob) next[slot] = URL.createObjectURL(row.blob);
    }
    Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    urls = next;
    subs.forEach((f) => f());
  } catch {
    /* no storage: the built-in look */
  }
}

/**
 * Bring the brand pictures up to date with the published manifest. Everyone gets them (families,
 * classes, teachers, the demo), so it doesn't depend on being signed in. Never throws.
 */
export async function syncBrand() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  // Like content packs: only devices that talk to the server. The demo family and a
  // first visit keep the built-in look until someone signs in.
  const mode = useFamily.getState().mode;
  if (mode !== "account" && mode !== "class") return;
  try {
    const db = contentStore();
    const manifest = await api.contentManifest(CHANNEL);
    const entry = manifest?.brand;
    const kept = (await db.meta.get("brand"))?.value;
    if (!entry) {
      if (kept) {
        await db.meta.delete("brand");
        await db.brand.clear();
        await installBrand(); // back to the built-in look straight away
      }
      return;
    }
    const doc = kept?.hash === entry.hash ? kept.doc : await api.contentPack(entry.file);
    const want = new Set(Object.values(doc.brand || {}).map((v) => v?.asset).filter(Boolean));
    for (const id of want) {
      if (await db.brand.get(id)) continue;
      const r = await fetch(`${UPLOADS_BASE}${encodeURIComponent(id)}`);
      if (r.ok) await db.brand.put({ id, blob: await r.blob() });
    }
    for (const id of await db.brand.toCollection().primaryKeys()) if (!want.has(String(id))) await db.brand.delete(id);
    await db.meta.put({ key: "brand", value: { hash: entry.hash, doc } });
    // Newly published pictures show now, not only the next time the app starts.
    if (kept?.hash !== entry.hash) await installBrand();
  } catch {
    /* offline or no room: the built-in look keeps working */
  }
}
