/**
 * GAM-08 Subject games pack: each subject's signature game, unlocked by finishing the unit it
 * builds on (all its lessons played). Pure rules and the small data each game needs.
 */
import { shuffle } from "./random.js";

/**
 * The signature games, in Games-corner order.
 * @type {Array<{ id: string, subject: string, unit: string, emoji: string }>}
 */
export const SIGNATURE_GAMES = [
  { id: "mixer", subject: "colours", unit: "mixing-colours", emoji: "🎨" },
  { id: "feed", subject: "animals", unit: "where-animals-live", emoji: "🥕" },
];

export const SIGNATURE_IDS = SIGNATURE_GAMES.map((g) => g.id);
export const signatureGame = (id) => SIGNATURE_GAMES.find((g) => g.id === id) || null;

/**
 * Open once every lesson of its unit has been played.
 * @param {{ unit: string }} game @param {{ lessons: { id: string }[] } | null} unit
 * @param {Record<string, number>} progress
 */
export const signatureOpen = (game, unit, progress) =>
  !!unit && unit.id === game.unit && unit.lessons.length > 0 && unit.lessons.every((l) => (progress[l.id] || 0) > 0);

const roundsFor = (band, [seedling, sprout, older]) => (band === "seedling" ? seedling : band === "sprout" ? sprout : older);

/* ---------- Colour mixer ---------- */

/** Paint colours (names as the children say them). */
export const PAINTS = {
  red: "#e63946",
  yellow: "#ffd60a",
  blue: "#1d6fe0",
  white: "#ffffff",
  orange: "#f8961e",
  green: "#43aa3b",
  purple: "#8e44ad",
  pink: "#ff8fab",
  "light blue": "#8ecae6",
  "light yellow": "#fff3a3",
};

const RECIPES = [
  ["red", "yellow", "orange"],
  ["yellow", "blue", "green"],
  ["red", "blue", "purple"],
  ["red", "white", "pink"],
  ["blue", "white", "light blue"],
  ["yellow", "white", "light yellow"],
];

/** What two paints make together (the same paint twice stays itself). */
export function mixPaints(a, b) {
  if (a === b) return a;
  const hit = RECIPES.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  return hit ? hit[2] : null;
}

/** The two paints that make a colour. */
export const recipeFor = (colour) => {
  const hit = RECIPES.find((r) => r[2] === colour);
  return hit ? [hit[0], hit[1]] : null;
};

/**
 * One game: the paint pots (red, yellow, blue; Explorers and up also get white) and the
 * colours to make (orange, green and purple; then pink and light blue with white).
 */
export function mixerGame(band, r) {
  const older = band !== "seedling" && band !== "sprout";
  const pots = older ? ["red", "yellow", "blue", "white"] : ["red", "yellow", "blue"];
  const targets = [...shuffle(["orange", "green", "purple"], r), ...(older ? shuffle(["pink", "light blue"], r) : [])];
  return { pots, targets: targets.slice(0, roundsFor(band, [3, 3, 5])) };
}

/* ---------- Feed the animal ---------- */

/** Food pictures. */
export const FOODS = {
  grass: "🌿",
  carrot: "🥕",
  banana: "🍌",
  corn: "🌽",
  flower: "🌸",
  bamboo: "🎋",
  fish: "🐟",
  meat: "🍖",
  worm: "🪱",
  hay: "🌾",
};

/**
 * Who eats what, kept simple and true. `food` is the one asked for; `eats` lists everything
 * the animal eats from the food list, so none of those is ever offered as a wrong answer
 * (a hen eats worms too; cows, horses and rabbits all eat grass and hay).
 */
export const FEEDS = [
  { animal: "cow", emoji: "🐄", food: "grass", eats: ["grass", "hay"] },
  { animal: "rabbit", emoji: "🐇", food: "carrot", eats: ["carrot", "grass", "hay"] },
  { animal: "monkey", emoji: "🐒", food: "banana", eats: ["banana", "flower"] },
  { animal: "hen", emoji: "🐔", food: "corn", eats: ["corn", "worm", "grass"] },
  { animal: "bee", emoji: "🐝", food: "flower", eats: ["flower"] },
  { animal: "panda", emoji: "🐼", food: "bamboo", eats: ["bamboo"] },
  { animal: "cat", emoji: "🐈", food: "fish", eats: ["fish", "meat"] },
  { animal: "lion", emoji: "🦁", food: "meat", eats: ["meat"] },
  { animal: "bird", emoji: "🐦", food: "worm", eats: ["worm", "corn"] },
  { animal: "horse", emoji: "🐎", food: "hay", eats: ["hay", "grass", "carrot"] },
];

/**
 * One game: hungry animals (4, 5 or 6 by band), each with its food and two foods it doesn't
 * eat, so there's exactly one right answer.
 */
export function feedGame(band, r) {
  const animals = shuffle(FEEDS, r).slice(0, roundsFor(band, [4, 5, 6]));
  return animals.map((a) => {
    const others = shuffle(
      Object.keys(FOODS).filter((f) => !a.eats.includes(f)),
      r,
    ).slice(0, 2);
    return { ...a, foods: shuffle([a.food, ...others], r).map((food) => ({ food, emoji: FOODS[food] })) };
  });
}
