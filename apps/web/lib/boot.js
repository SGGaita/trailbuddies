"use client";
import { useSyncExternalStore } from "react";

/**
 * ONB-15: what the launch splash and the loading view show: whether the app has finished
 * starting, and progress while content downloads. A tiny store, readable outside React.
 */
let state = { ready: false, progress: /** @type {any} */ (null), startedAt: Date.now() };
const subs = new Set();
const emit = () => subs.forEach((f) => f());

/** The app has started: the saved family, stored packs and brand pictures are in. */
export function setReady() {
  if (state.ready) return;
  state = { ...state, ready: true };
  emit();
}
/** @param {{ packs?: { done: number, total: number }, audio?: { done: number, total: number } } | null} progress */
export function setProgress(progress) {
  state = { ...state, progress };
  emit();
}
export const getBoot = () => state;
const subscribe = (f) => (subs.add(f), () => subs.delete(f));
/** @returns {typeof state} */
export const useBoot = () => useSyncExternalStore(subscribe, getBoot, getBoot);
