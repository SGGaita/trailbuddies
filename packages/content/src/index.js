/**
 * Built-in content packs. JSON files are the source of truth; this module
 * gives apps a small read API over them. A new unit needs a JSON file, a catalogue entry
 * and `pnpm --filter @trailbuddies/content units:index` (the validator checks all three).
 */
import catalogue from "./catalogue.json" with { type: "json" };
import { ALL_UNITS, ALL_ASSETS } from "./units/all.js";
import buddyEn from "./buddy/en.json" with { type: "json" };
import zipEn from "./buddy/en.zip.json" with { type: "json" };
import tumiEn from "./buddy/en.tumi.json" with { type: "json" };
import jumboEn from "./buddy/en.jumbo.json" with { type: "json" };
import kikiEn from "./buddy/en.kiki.json" with { type: "json" };
import coachEn from "./buddy/en.coach.json" with { type: "json" };
import partnerEn from "./buddy/en.partner.json" with { type: "json" };
import builtInBadges from "./badges/built-in.json" with { type: "json" };
import economy from "./economy.json" with { type: "json" };

/** Units with full content, by id. */
export const UNITS = Object.fromEntries(ALL_UNITS.map((u) => [u.id, u]));
/** Units shipped inside this build (they have their own pages); others come from packs. */
export const BUILT_IN_UNIT_IDS = new Set(ALL_UNITS.map((u) => u.id));
/** Every bundled unit (CMS-09 voice lines). */
export const ALL_UNITS_LIST = ALL_UNITS;
export { ALL_ASSETS };

export { catalogue, builtInBadges };
/** Trails built into this app (others arrive in content packs, CMS-05). */
export const BUILT_IN_SUBJECT_IDS = new Set(catalogue.subjects.map((s) => s.id));

/**
 * Trails on the map, in map order. Archived trails (CMS-05) are left out for everyone;
 * children keep their stars, badges and treasure from them.
 * @returns {typeof catalogue.subjects}
 */
export const getSubjects = () => catalogue.subjects.filter((s) => !s.archived);
/** Every trail, archived ones too (for history and reports). */
export const getAllSubjects = () => catalogue.subjects;

/** @param {string} id */
export const getSubject = (id) => catalogue.subjects.find((s) => s.id === id) || null;

/**
 * Draft units (written but not yet approved, CNT-04) play in development and previews only.
 * A production build sets NEXT_PUBLIC_TB_CHANNEL=production and hides them from children.
 */
export const SHOW_DRAFTS =
  typeof process === "undefined" || process.env.NEXT_PUBLIC_TB_CHANNEL !== "production";

/**
 * Playable units for a subject, in trail order.
 * @param {string} subjectId
 * @param {{ drafts?: boolean }} [opts]
 */
export const playableUnits = (subjectId, { drafts = SHOW_DRAFTS } = {}) =>
  (getSubject(subjectId)?.units || [])
    .map((u) => UNITS[u.id])
    .filter((u) => u && (u.status === "ready" || (drafts && u.status === "draft")))
    .map((u) => withVariant(u));

/** Where the web app serves unit illustrations (apps/web/public/art/units/<asset path>). */
export const ART_BASE = "/art/units/";

/**
 * Which illustrations show (CNT-03): approved ones everywhere; in development and previews
 * also ones still in review, so a grown-up can check them on screen before approving.
 * @param {{ review_status: string }} asset
 * @param {{ drafts?: boolean }} [opts]
 */
export const assetShows = (asset, { drafts = SHOW_DRAFTS } = {}) =>
  !!asset && (asset.review_status === "approved" || (drafts && asset.review_status === "reviewed"));

/**
 * Give each item whose illustration may show an `imageSrc` (the emoji stays as the fallback).
 * @param {any} unit @param {any} manifest
 */
export function attachImages(unit, manifest, opts) {
  const byId = new Map((manifest?.assets || []).map((a) => [a.id, a]));
  const lists = [unit.items, ...Object.values(unit.variants || {}).map((v) => v.items)];
  for (const it of lists.flat()) {
    const asset = it.image && byId.get(it.image);
    if (assetShows(asset, opts)) it.imageSrc = assetSrc(asset);
    else delete it.imageSrc;
  }
  // LES-21: scene pictures go through the same review as item pictures.
  for (const scene of unit.scenes || []) {
    const asset = byId.get(scene.image);
    if (assetShows(asset, opts)) {
      scene.imageSrc = assetSrc(asset);
      delete scene.hidden;
    } else {
      delete scene.imageSrc;
      scene.hidden = true; // no approved picture here yet: its steps fall back to listen-tap
    }
  }
  return unit;
}

/** Pictures staff uploaded in the content admin (CMS-03) are served by the API once approved. */
export const UPLOADS_BASE = "/api/content/assets/";
/** @param {{ path: string }} asset */
export const assetSrc = (asset) =>
  asset.path.startsWith("uploads/") ? UPLOADS_BASE + asset.path.slice("uploads/".length) : ART_BASE + asset.path;

/** CMS-04: a draft unit a staff member is previewing (never saved, never seen by children). */
const PREVIEW = {};
/** @param {any} unit @param {any} [manifest] */
export function setPreviewUnit(unit, manifest) {
  PREVIEW[unit.id] = attachImages(JSON.parse(JSON.stringify(unit)), manifest, { drafts: true });
}
export const clearPreviewUnit = (id) => delete PREVIEW[id];
/**
 * CMS-02: the content files exactly as they are in the code, kept before pictures are
 * attached or packs installed. The content admin imports this as version 1.
 */
const BUNDLED = JSON.stringify({ catalogue, units: ALL_UNITS, assets: ALL_ASSETS, badges: builtInBadges });
export const bundledContent = () => JSON.parse(BUNDLED);
ALL_UNITS.forEach((u) => attachImages(u, ALL_ASSETS[u.id]));

/** Units with content a child can play here, in trail order. @param {string} subjectId */
export const getReadyUnits = (subjectId) => playableUnits(subjectId);

/**
 * Full unit content, or null if the unit is only planned.
 * @param {string} id
 */
export const getUnit = (id) => {
  if (PREVIEW[id]) return withVariant(PREVIEW[id]);
  const u = UNITS[id];
  return u && (u.status === "ready" || (SHOW_DRAFTS && u.status === "draft")) ? withVariant(u) : null;
};

/**
 * CNT-06: which version of a unit with variants this family sees. For 'My seasons' this is
 * the country's seasons set (`countryRules(country).seasons`); the app sets it when the
 * family loads or changes country. The base unit is used when no variant matches.
 */
let VARIANT = { seasons: "four-seasons" };
/** @param {{ seasons?: string }} v */
export const setVariant = (v) => {
  VARIANT = { ...VARIANT, ...v };
};
export const currentVariant = () => VARIANT;

const RESOLVED = new WeakMap();
/** The unit with its items, groups and lessons swapped for the family's variant (same object while it doesn't change). */
export function withVariant(u, variant = VARIANT) {
  const key = variant.seasons;
  const v = u.variants?.[key];
  if (!v) return u;
  const cache = RESOLVED.get(u) || {};
  if (!cache[key]) {
    cache[key] = { ...u, summary: v.summary || u.summary, groups: v.groups || u.groups, items: v.items, lessons: v.lessons, variant: key };
    RESOLVED.set(u, cache);
  }
  return cache[key];
}

/**
 * Install a downloaded content pack (CNT-02, OFF-02): its units replace the built-in copies
 * and its catalogue entries are merged into the subject (new units are added at the end).
 * Called before the app first renders, so a new pack takes effect on the next launch.
 * @param {any} pack a "pack/1" document from the content API
 * @returns {boolean} false if it isn't a content pack
 */
export function installPack(pack) {
  if (pack?.schema !== "pack/1") return false;
  if (!pack.subject?.id || !Array.isArray(pack.units)) return false;
  let subject = catalogue.subjects.find((s) => s.id === pack.subject.id);
  if (!subject) {
    // A trail added in the content admin (CMS-05): it joins the map.
    if (!pack.subject.name || !pack.subject.place || !pack.subject.island) return false;
    subject = { ...pack.subject, units: [] };
    catalogue.subjects.push(subject);
  }
  for (const u of pack.units)
    if (u?.schema === "unit/1" && u.subject === subject.id)
      UNITS[u.id] = attachImages(u, pack.assets?.[u.id] || ALL_ASSETS[u.id]);
  for (const entry of pack.subject.units || []) {
    const i = subject.units.findIndex((e) => e.id === entry.id);
    if (i >= 0) subject.units[i] = { ...subject.units[i], ...entry };
    else subject.units.push(entry);
  }
  return true;
}

/**
 * Lesson ids for a unit, from content if available, otherwise numbered from the catalogue.
 * @param {{ id: string, lessons?: number }} entry catalogue unit entry
 * @returns {string[]}
 */
export function lessonIds(entry) {
  const unit = UNITS[entry.id];
  if (unit) return unit.lessons.map((l) => l.id);
  return Array.from({ length: entry.lessons || 6 }, (_, i) => `${entry.id}-${i + 1}`);
}

/** Buddy script table (BUD-08): lines by language, buddy and event. Writers add lines in JSON. */
// BUD-10: "coach" lines are the grown-up tone every buddy uses with learners aged 8 to 17.
// ONB-08: "partner" lines are the study-partner tone for adult learners (18 and up).
const SCRIPTS = { en: { all: buddyEn, zip: zipEn, tumi: tumiEn, jumbo: jumboEn, kiki: kikiEn, coach: coachEn, partner: partnerEn } };

/** CMS-09: the buddy scripts for a language, for the voice lines list in /admin. */
export const buddyScripts = (lang = "en") => SCRIPTS[lang] || SCRIPTS.en;

/** Warnings for missing lines, in development only. */
const warn = (msg) => {
  if (typeof process !== "undefined" && process.env?.NODE_ENV !== "production") console.warn(msg);
};

/**
 * Every line for an event: the buddy's own lines first, then the shared ones, then the
 * generic fallback (with a development warning).
 * @param {string} event
 * @param {{ buddy?: string | null, lang?: string }} [opts] buddy may carry a style: "zip:coach" or "zip:partner"
 * @returns {string[]}
 */
export function linesFor(event, { buddy, lang = "en" } = {}) {
  const table = SCRIPTS[lang] || SCRIPTS.en;
  // BUD-10: "zip:coach" is Zip speaking in the coach tone; coach lines come first.
  const [who, style] = String(buddy || "").split(":");
  buddy = who || null;
  // ONB-08: the partner tone falls back to the coach tone before the buddy's own lines.
  const partner = style === "partner" && table.partner?.events[event];
  if (partner?.length) return partner;
  const coach = (style === "coach" || style === "partner") && table.coach?.events[event];
  if (coach?.length) return coach;
  const own = buddy && table[buddy]?.events[event];
  if (own?.length) return own;
  const shared = table.all.events[event];
  if (shared?.length) return shared;
  warn(`[buddy] no line for "${event}"${buddy ? ` (${buddy})` : ""}; using the fallback`);
  return table.all.events.fallback;
}

const fill = (line, vars) => line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

/**
 * A buddy line for an event, with {name}-style placeholders filled.
 * @param {string} event e.g. "greet.back"
 * @param {Record<string, string | number>} [vars]
 * @param {number} [pick] which variant (wraps around); defaults to the first
 * @param {string | null} [buddy]
 */
export function buddyLine(event, vars = {}, pick = 0, buddy = null) {
  const lines = linesFor(event, { buddy });
  return fill(lines[pick % lines.length], vars);
}

/**
 * Variety rule (BUD-06): a random line for the event, never the same as `last`.
 * @param {string} event
 * @param {{ buddy?: string | null, vars?: Record<string, string | number>, last?: string | null, r?: () => number }} [opts]
 */
export function buddySays(event, { buddy = null, vars = {}, last = null, r = Math.random } = {}) {
  const lines = linesFor(event, { buddy }).map((l) => fill(l, vars));
  const pool = lines.length > 1 ? lines.filter((l) => l !== last) : lines;
  return pool[Math.floor(r() * pool.length)];
}

/** The reward economy (RWD-09): earning amounts, the daily cap, badge payouts and shop prices. */
export { economy };

import library from "./library.json" with { type: "json" };

/**
 * The built-in picture library for the Lesson Builder (BLD-02): a curated set plus every
 * picture the content units use, each with a name and tags to search.
 * @returns {Array<{ emoji: string, name: string, tags: string[] }>}
 */
export function libraryPictures() {
  const out = [...library.pictures];
  const seen = new Set(out.map((p) => p.emoji));
  for (const u of Object.values(UNITS))
    for (const it of u.items)
      if (it.emoji && !seen.has(it.emoji) && !/^\d/.test(it.label)) {
        seen.add(it.emoji);
        out.push({ emoji: it.emoji, name: it.label.toLowerCase(), tags: [u.subject] });
      }
  return out;
}

/**
 * Search the picture library: names first, then tags. Empty query → everything.
 * @param {string} query
 */
export function searchLibrary(query) {
  const q = String(query || "")
    .trim()
    .toLowerCase();
  const all = libraryPictures();
  if (!q) return all;
  const byName = all.filter((p) => p.name.includes(q));
  const byTag = all.filter((p) => !byName.includes(p) && p.tags.some((t) => t.startsWith(q)));
  return [...byName, ...byTag];
}
export { LEGAL } from "./legal/en.js";
export { HELP_TOPICS, HELP_ARTICLES, searchHelp, helpFor } from "./help/en.js";

/**
 * The map from the content manifest (CMS-05): trail order, names, archived trails, uploaded
 * island art, and trails added in the content admin. Applied before the app first renders,
 * so a published change takes effect on the next launch, offline too.
 * @param {any[] | undefined} map manifest.map
 */
export function installMap(map) {
  if (!Array.isArray(map) || !map.length) return false;
  const byId = new Map(catalogue.subjects.map((s) => [s.id, s]));
  for (const m of map) {
    if (!m?.id) continue;
    const s = byId.get(m.id);
    const { units, ...rest } = m;
    if (s) {
      for (const k of ["art", "archived"]) if (!(k in rest)) delete s[k];
      Object.assign(s, rest);
      // Unit order follows the published trail; units this build doesn't know are added.
      const entries = new Map(s.units.map((e) => [e.id, e]));
      const ordered = (units || []).map((e) => ({ ...(entries.get(e.id) || {}), ...e }));
      s.units = [...ordered, ...s.units.filter((e) => !ordered.some((o) => o.id === e.id))];
    } else {
      const added = { ...rest, units: units || [] };
      catalogue.subjects.push(added);
      byId.set(m.id, added);
    }
  }
  // Map order: published trails first in their order, then any the manifest doesn't mention.
  const order = map.map((m) => m.id);
  catalogue.subjects.sort((a, b) => {
    const i = order.indexOf(a.id);
    const j = order.indexOf(b.id);
    return (i < 0 ? 1e6 : i) - (j < 0 ? 1e6 : j);
  });
  return true;
}

/**
 * Built-in badges from the content admin (CMS-08), replacing the bundled list in place so every
 * screen sees them. Badges children earned stay theirs even if a badge is retired.
 * @param {any} doc a "badges/1" document from the content API
 */
export function installBadges(doc) {
  if (doc?.schema !== "badges/1" || !Array.isArray(doc.badges) || !doc.badges.length) return false;
  builtInBadges.splice(0, builtInBadges.length, ...doc.badges);
  return true;
}

/** Where an uploaded island or badge picture is served from (CMS-05, CMS-08). */
export const uploadSrc = (mediaId) => (mediaId ? `${UPLOADS_BASE}${mediaId}` : null);
