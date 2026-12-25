/**
 * BLD-14 Desktop Lesson Builder: image files dropped onto the builder become cards, named after
 * the files.
 */
import { CARD_LIMITS, LIMITS } from "./custom.js";

/** What cameras, phones and chat apps call a picture: no use as a card's name. */
const CAMERA =
  /^(img|image|photo|picture|pic|dsc[a-z]?|dcim|pxl|mvimg|p|snapchat|fb img|whatsapp image|signal|screenshot|screen shot|scan|scanned|untitled|download|unnamed|capture|received|inshot|collage)$/;

/**
 * A card name from a file name: "red_apple-2.jpg" → "Red apple". Names a camera gave
 * ("IMG_4021.jpg", "20261224_101500.jpg") give "", for the grown-up to fill in.
 * @param {string} fileName
 */
export function labelFromFile(fileName) {
  const base = String(fileName || "")
    .split(/[\\/]/)
    .pop()
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .normalize("NFC");
  const words = base
    .replace(/\s*\(\d+\)\s*$/, "") // a second download: "cat (1)"
    .replace(/[\s_-]+(copy|edited)$/i, "")
    .replace(/[_-]\d+$/, "") // a numbered set: "apple-2"
    .replace(/^[A-Za-z]?[a-z]+([A-Z][a-z]+)+$/, (w) => w.replace(/(?!^)([A-Z])/g, (c) => ` ${c.toLowerCase()}`)) // redApple
    .replace(/[_+.\-–—]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // What's left once dates, times and counters go: nothing, or a camera's own word.
  const real = words
    .replace(/\b(at|am|pm|wa)\b/gi, " ")
    .replace(/\b(wa)?\d+\b/gi, " ")
    .replace(/(\D)\d+$/, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  // A code, not a word: a7f3c91be02d, or one with dashes in it.
  const coded = words.split(" ").some((w) => w.length >= 8 && /\d.*\d/.test(w) && /[a-z]\d|\d[a-z]/i.test(w));
  const numberCard = /^\d{1,2}$/.test(words); // "7.png" for a number card
  if (!numberCard && (!/\p{L}{2}/u.test(real) || CAMERA.test(real) || coded)) return "";
  return (words[0].toUpperCase() + words.slice(1)).slice(0, LIMITS.label).trim();
}

const IMAGE_NAME = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp)$/i;

/**
 * Which dropped files become cards: images, in file-name order (2 before 10), as many as fit.
 * @template {{ name: string, type?: string }} F
 * @param {F[]} files @param {number} have cards already in the lesson
 * @returns {{ take: F[], left: number, notImages: number }}
 */
export function planDrop(files, have) {
  const images = files.filter((f) => (f.type ? f.type.startsWith("image/") && f.type !== "image/svg+xml" : IMAGE_NAME.test(f.name)));
  const sorted = [...images].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" }));
  const room = Math.max(0, CARD_LIMITS.max - have);
  return { take: sorted.slice(0, room), left: Math.max(0, images.length - room), notImages: files.length - images.length };
}

/** Cards that still need a name. @param {{ label?: string }[]} cards */
export const unnamed = (cards) => cards.filter((c) => !String(c.label || "").trim()).length;
