// Lesson sound effects (LES-02). Plays the sound files in /sounds when they load, and
// falls back to the same chime made with Web Audio (no file needed, works offline).
// Respects the family's "Sounds" setting.
import { useFamily } from "./store";

/** @typedef {"right" | "miss" | "done" | "trophy" | "badge" | "unlock" | "treasure" | "tap" | "game-start" | "game-win" | "game-flip" | "game-match"} SoundName */

const NOTES = {
  right: [
    [1046.5, 0, 0.25],
    [1568, 0.09, 0.35],
  ],
  miss: [[330, 0, 0.22]],
  done: [
    [1046.5, 0, 0.3],
    [1318.5, 0.12, 0.3],
    [1568, 0.24, 0.3],
    [2093, 0.36, 0.6],
  ],
  // CMS-11: built-in sounds for the other slots (soft chimes; staff can replace each one).
  trophy: [
    [784, 0, 0.25],
    [1046.5, 0.15, 0.25],
    [1318.5, 0.3, 0.25],
    [1568, 0.45, 0.7],
  ],
  badge: [
    [1318.5, 0, 0.2],
    [1760, 0.1, 0.4],
  ],
  unlock: [
    [659, 0, 0.18],
    [988, 0.1, 0.3],
  ],
  treasure: [
    [1568, 0, 0.12],
    [2093, 0.08, 0.12],
    [2637, 0.16, 0.3],
  ],
  tap: [[880, 0, 0.06]],
  "game-start": [
    [523, 0, 0.15],
    [784, 0.12, 0.25],
  ],
  "game-win": [
    [784, 0, 0.2],
    [988, 0.12, 0.2],
    [1175, 0.24, 0.2],
    [1568, 0.36, 0.5],
  ],
  "game-flip": [[660, 0, 0.08]],
  "game-match": [
    [988, 0, 0.12],
    [1318.5, 0.08, 0.25],
  ],
};

/** The files that ship with the app; other slots use their built-in chime. */
const SHIPPED = new Set(["right", "miss", "done"]);

const files = new Map();
let ctx = null;

function synth(name) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    for (const [freq, at, dur] of NOTES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + at);
      if (name === "miss") osc.frequency.linearRampToValueAtTime(freq - 80, now + at + dur);
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(name === "miss" ? 0.12 : 0.18, now + at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + at);
      osc.stop(now + at + dur + 0.02);
    }
  } catch {
    /* no audio on this device */
  }
}

/** CMS-12: published sound effects by slot (voicePacks.js fills these in). */
const overrides = new Map();
/** @param {string} slot @param {string} url */
export const registerSound = (slot, url) => {
  overrides.set(slot, url);
  files.delete(slot);
};

/** @param {SoundName} name */
export function playSound(name) {
  if (typeof window === "undefined" || !useFamily.getState().settings?.sound) return;
  if (overrides.has(name)) {
    let el = files.get(name);
    if (!el) {
      el = new Audio(overrides.get(name));
      files.set(name, el);
    }
    try {
      el.currentTime = 0;
      const p = el.play();
      if (p && p.catch) p.catch(() => synth(name));
    } catch {
      synth(name);
    }
    return;
  }
  if (!SHIPPED.has(name)) return synth(name);
  let el = files.get(name);
  if (!el) {
    el = new Audio(`/sounds/${name}.wav`);
    el.preload = "auto";
    files.set(name, el);
  }
  try {
    el.currentTime = 0;
    const p = el.play();
    if (p && p.catch) p.catch(() => synth(name));
  } catch {
    synth(name);
  }
}

/**
 * CMS-11: play a slot's built-in sound in /admin, whatever the family setting.
 * @param {SoundName} name
 */
export function previewBuiltIn(name) {
  if (typeof window === "undefined") return;
  if (!SHIPPED.has(name)) return synth(name);
  const el = new Audio(`/sounds/${name}.wav`);
  el.play().catch(() => synth(name));
}
