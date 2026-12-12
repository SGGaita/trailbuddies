"use client";
import { useSyncExternalStore } from "react";

/**
 * Installing the app on a phone, tablet or computer. Chrome, Edge and Samsung Internet offer
 * an install prompt (beforeinstallprompt), caught here as early as possible; iPhone and iPad
 * have none, so grown-ups are shown the Share → Add to Home Screen steps instead.
 */
let deferred = /** @type {any} */ (null);
let installed = false;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // we show our own button
    deferred = e;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
}

function snapshot() {
  if (typeof window === "undefined") return "none";
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || /** @type {any} */ (navigator).standalone;
  if (installed || standalone) return "installed";
  if (deferred) return "prompt";
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

/** "prompt" (we can show the install prompt), "ios" (show the steps), "installed" or "none". */
export function useInstall() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    snapshot,
    () => "none",
  );
}

/** Shows the browser's install prompt. Resolves true when the grown-up accepted. */
export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  e.prompt();
  const { outcome } = await e.userChoice.catch(() => ({ outcome: "dismissed" }));
  if (outcome === "accepted") installed = true;
  emit();
  return outcome === "accepted";
}
