/**
 * Content validation: JSON Schema checks (Ajv, draft 2020-12) plus cross-checks
 * that a schema can't express (ids unique, lesson items exist, catalogue matches units).
 * Works in Node and in the browser (the content admin checks edits as they're typed), so the
 * schemas are imported as JSON modules rather than read from disk.
 */
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import common from "./schemas/common.json" with { type: "json" };
import item from "./schemas/item.json" with { type: "json" };
import unitSchema from "./schemas/unit.json" with { type: "json" };
import catalogueSchema from "./schemas/subject-catalogue.json" with { type: "json" };
import badge from "./schemas/badge.json" with { type: "json" };
import buddyScript from "./schemas/buddy-script.json" with { type: "json" };
import assets from "./schemas/asset-manifest.json" with { type: "json" };
import economy from "./schemas/economy.json" with { type: "json" };

const SCHEMAS = {
  "common.json": common,
  "item.json": item,
  "unit.json": unitSchema,
  "subject-catalogue.json": catalogueSchema,
  "badge.json": badge,
  "buddy-script.json": buddyScript,
  "asset-manifest.json": assets,
  "economy.json": economy,
};
/** Every schema by file name (the API keeps a copy in sync: services/api/app/content_schemas.json). */
export { SCHEMAS };
const load = (name) => SCHEMAS[name];

/** @typedef {"unit" | "catalogue" | "badge" | "buddy-script" | "assets" | "item" | "economy"} Kind */
/** @typedef {{ valid: boolean, errors: string[] }} Result */

const FILES = {
  item: "item.json",
  unit: "unit.json",
  catalogue: "subject-catalogue.json",
  badge: "badge.json",
  "buddy-script": "buddy-script.json",
  assets: "asset-manifest.json",
  economy: "economy.json",
};

let ajv;
function compiler() {
  if (ajv) return ajv;
  ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true });
  addFormats(ajv);
  ajv.addSchema(load("common.json"));
  for (const f of Object.values(FILES)) ajv.addSchema(load(f));
  return ajv;
}

const ID = (kind) => `https://trailbuddies.africa/schema/${FILES[kind]}`;

/** Every kind this package can validate. */
export const KINDS = Object.keys(FILES);

/**
 * Validate one document.
 * @param {Kind} kind
 * @param {unknown} data
 * @returns {Result}
 */
export function validate(kind, data) {
  if (!FILES[kind]) throw new Error(`Unknown content kind: ${kind}`);
  const check = compiler().getSchema(ID(kind));
  const ok = check(data);
  const errors = ok
    ? []
    : check.errors.map(
        (e) =>
          `${e.instancePath || "(root)"} ${e.message}${e.params?.allowedValues ? ": " + e.params.allowedValues.join(", ") : ""}`,
      );
  if (ok && kind === "unit") errors.push(...unitChecks(/** @type {any} */ (data)));
  if (ok && kind === "catalogue") errors.push(...catalogueChecks(/** @type {any} */ (data)));
  return { valid: errors.length === 0, errors };
}

function dupes(list) {
  const seen = new Set();
  const out = new Set();
  for (const x of list) (seen.has(x) ? out : seen).add(x);
  return [...out];
}

/** Rules for a unit that JSON Schema can't express. */
export function unitChecks(unit) {
  const errors = [];
  const ids = unit.items.map((i) => i.id);
  for (const d of dupes(ids)) errors.push(`item id "${d}" is used twice`);
  for (const d of dupes(unit.lessons.map((l) => l.id))) errors.push(`lesson id "${d}" is used twice`);
  const known = new Set(ids);
  const introduced = new Set();
  unit.lessons.forEach((l, i) => {
    if (!l.focus.length && !(l.review || []).length)
      errors.push(`lesson "${l.id}": needs new (focus) or review items`);
    if (!l.id.startsWith(unit.id + "-")) errors.push(`lesson ${i + 1}: id should start with "${unit.id}-"`);
    for (const f of l.focus) {
      if (!known.has(f)) errors.push(`lesson "${l.id}": focus item "${f}" is not in items`);
      introduced.add(f);
    }
    for (const r of l.review || []) {
      if (!known.has(r)) errors.push(`lesson "${l.id}": review item "${r}" is not in items`);
      else if (!introduced.has(r))
        errors.push(`lesson "${l.id}": review item "${r}" hasn't been introduced yet`);
    }
    for (const e of l.exercises) {
      if (e.choices && e.choices > unit.items.length)
        errors.push(`lesson "${l.id}": ${e.choices} choices but only ${unit.items.length} items`);
    }
  });
  const unused = ids.filter((id) => !introduced.has(id));
  if (unused.length) errors.push(`items never introduced in a lesson: ${unused.join(", ")}`);
  // CNT-12: word building points at words in this unit and spells out.
  const byLabel = (id) => unit.items.find((x) => x.id === id);
  for (const it of unit.items) {
    const b = it.build;
    if (!b) continue;
    const word = it.label.toLowerCase();
    if (b.join) {
      const [p, q] = b.join.map(byLabel);
      if (!p || !q) errors.push(`item "${it.id}": join points at a word that isn't in this unit`);
      else if (p.label.toLowerCase() + q.label.toLowerCase() !== word) errors.push(`item "${it.id}": ${p.label} + ${q.label} doesn't make ${it.label}`);
    } else if (b.from) {
      const f = byLabel(b.from);
      if (!f || f.id === it.id) errors.push(`item "${it.id}": builds from "${b.from}", which is not another item in this unit`);
      else if (b.add && f.label.toLowerCase() + b.add !== word) errors.push(`item "${it.id}": ${f.label} + ${b.add} doesn't make ${it.label}`);
      else if (!b.add && f.label.length !== it.label.length) errors.push(`item "${it.id}": ${f.label} and ${it.label} need the same number of letters to change one`);
    } else errors.push(`item "${it.id}": build needs from or join`);
  }
  // CNT-10: an opposite points at another item in the unit, and back.
  for (const it of unit.items)
    if (it.opposite) {
      const o = unit.items.find((x) => x.id === it.opposite);
      if (!o || o.id === it.id) errors.push(`item "${it.id}": its opposite "${it.opposite}" is not another item in this unit`);
      else if (o.opposite && o.opposite !== it.id) errors.push(`item "${it.id}": its opposite "${o.id}" points at "${o.opposite}" instead`);
    }
  // LES-21: scene hunts point at items that exist; a scene-hunt step needs a scene.
  for (const d of dupes((unit.scenes || []).map((s) => s.id))) errors.push(`scene id "${d}" is used twice`);
  for (const s of unit.scenes || []) {
    for (const d of dupes(s.hotspots.map((h) => h.id))) errors.push(`scene "${s.id}": hotspot id "${d}" is used twice`);
    for (const h of s.hotspots)
      if (h.item && !known.has(h.item)) errors.push(`scene "${s.id}": hotspot "${h.id}" points at "${h.item}", which is not in items`);
  }
  if (!unit.scenes?.length && unit.lessons.some((l) => l.exercises.some((e) => e.type === "scene-hunt")))
    errors.push(`scene-hunt steps need a scene (add "scenes")`);
  // CNT-06: each variant is checked like a unit, and keeps the base lesson ids so progress carries over.
  const lessonIds = unit.lessons.map((l) => l.id).join(",");
  for (const [name, v] of Object.entries(unit.variants || {})) {
    const errs = unitChecks({ ...unit, groups: v.groups, items: v.items, lessons: v.lessons, variants: undefined });
    if (v.lessons.map((l) => l.id).join(",") !== lessonIds)
      errs.push(`lesson ids must match the base unit (${lessonIds})`);
    errors.push(...errs.map((e) => `variant "${name}": ${e}`));
  }
  return errors;
}

/** Rules for the subject catalogue. */
export function catalogueChecks(cat) {
  const errors = [];
  for (const d of dupes(cat.subjects.map((s) => s.id))) errors.push(`subject id "${d}" is used twice`);
  for (const d of dupes(cat.subjects.flatMap((s) => s.units.map((u) => u.id))))
    errors.push(`unit id "${d}" is used twice`);
  return errors;
}

/**
 * Check a unit file against its catalogue entry.
 * @returns {string[]}
 */
export function matchesCatalogue(unit, cat) {
  const subject = cat.subjects.find((s) => s.id === unit.subject);
  if (!subject) return [`unit "${unit.id}": subject "${unit.subject}" is not in the catalogue`];
  const entry = subject.units.find((u) => u.id === unit.id);
  if (!entry) return [`unit "${unit.id}" is not listed under ${subject.name} in the catalogue`];
  const errors = [];
  if (entry.title !== unit.title)
    errors.push(`unit "${unit.id}": title differs from catalogue ("${entry.title}")`);
  if (entry.band !== unit.band) errors.push(`unit "${unit.id}": band differs from catalogue (${entry.band})`);
  if (entry.status !== unit.status)
    errors.push(`unit "${unit.id}": status differs from catalogue (${entry.status})`);
  if (entry.lessons && entry.lessons !== unit.lessons.length)
    errors.push(`unit "${unit.id}": ${unit.lessons.length} lessons but catalogue says ${entry.lessons}`);
  return errors;
}

/**
 * Production gate: every asset must be approved.
 * @returns {string[]}
 */
export function unapprovedAssets(manifest) {
  return manifest.assets
    .filter((a) => a.review_status !== "approved")
    .map((a) => `asset "${a.id}" is ${a.review_status}`);
}
