/**
 * BLD-13 Organise my library: a grown-up groups their lessons into categories and puts them in
 * order. Each lesson is in one category, or in none ("loose"). Only ids are kept here, with the
 * family's settings, so moving a lesson never makes a new version of it.
 */

/** @typedef {{ id: string, name: string, lessons: string[] }} Category */
/** @typedef {{ categories: Category[], loose: string[] }} Library */
/** @typedef {{ id: string | null, name: string, lessons: any[] }} Section */

export const LIBRARY_LIMITS = { categories: 20, name: 40 };

const tidy = (s) =>
  String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, LIBRARY_LIMITS.name);

/**
 * The library as sections to show: every category in order (empty ones too), then lessons without
 * one. Lessons that aren't placed yet come first among those, newest first; ids of deleted
 * lessons, and a second mention of the same lesson, are ignored.
 * @param {{ id: string }[]} lessons oldest first @param {Library | null | undefined} library
 * @returns {Section[]}
 */
export function librarySections(lessons, library) {
  const left = new Map(lessons.map((l) => [l.id, l]));
  const take = (ids) =>
    (ids || []).flatMap((id) => {
      const l = left.get(id);
      left.delete(id);
      return l ? [l] : [];
    });
  const sections = (library?.categories || []).map((c) => ({ id: c.id, name: c.name, lessons: take(c.lessons) }));
  const loose = take(library?.loose);
  return [...sections, { id: null, name: "", lessons: [...[...left.values()].reverse(), ...loose] }];
}

/** Sections back to what's stored. @param {Section[]} sections @returns {Library} */
const toLibrary = (sections) => ({
  categories: sections.filter((s) => s.id !== null).map((s) => ({ id: s.id, name: s.name, lessons: s.lessons.map((l) => l.id) })),
  loose: (sections.find((s) => s.id === null)?.lessons || []).map((l) => l.id),
});

/** Is this name free (ignoring capitals), and not blank? @param {Library | null | undefined} library @param {string} name @param {string} [except] a category id being renamed */
export function categoryProblem(library, name, except) {
  const n = tidy(name).toLowerCase();
  if (!n) return "empty";
  const all = library?.categories || [];
  if (all.some((c) => c.id !== except && c.name.toLowerCase() === n)) return "taken";
  if (!except && all.length >= LIBRARY_LIMITS.categories) return "full";
  return null;
}

/** @param {any[]} lessons @param {Library | null | undefined} library @param {{ id: string, name: string }} category */
export function addCategory(lessons, library, { id, name }) {
  const now = toLibrary(librarySections(lessons, library));
  if (categoryProblem(now, name)) return now;
  return { ...now, categories: [...now.categories, { id, name: tidy(name), lessons: [] }] };
}

/** @param {any[]} lessons @param {Library | null | undefined} library @param {string} id @param {string} name */
export function renameCategory(lessons, library, id, name) {
  const now = toLibrary(librarySections(lessons, library));
  if (categoryProblem(now, name, id)) return now;
  return { ...now, categories: now.categories.map((c) => (c.id === id ? { ...c, name: tidy(name) } : c)) };
}

/** Delete a category; its lessons are kept, first among those without one. */
export function deleteCategory(lessons, library, id) {
  const now = toLibrary(librarySections(lessons, library));
  const gone = now.categories.find((c) => c.id === id);
  return { categories: now.categories.filter((c) => c.id !== id), loose: [...(gone?.lessons || []), ...now.loose] };
}

/** Move a category up (-1) or down (+1). */
export function moveCategory(lessons, library, id, by) {
  const now = toLibrary(librarySections(lessons, library));
  const i = now.categories.findIndex((c) => c.id === id);
  const to = i + by;
  if (i < 0 || to < 0 || to >= now.categories.length) return now;
  const categories = [...now.categories];
  [categories[i], categories[to]] = [categories[to], categories[i]];
  return { ...now, categories };
}

/**
 * Put a lesson in a category (or in none, `null`).
 * @param {any[]} lessons @param {Library | null | undefined} library @param {string} lessonId
 * @param {string | null} categoryId
 * @param {string} [onto] the lesson it was dropped on: it takes that lesson's place. Without it, the end.
 */
export function placeLesson(lessons, library, lessonId, categoryId, onto) {
  const sections = librarySections(lessons, library);
  const lesson = lessons.find((l) => l.id === lessonId);
  const target = sections.find((s) => s.id === categoryId);
  if (!lesson || !target || onto === lessonId) return toLibrary(sections);
  // Taken before anything moves, so dropping on a lesson further down lands after it.
  const at = onto ? target.lessons.findIndex((l) => l.id === onto) : -1;
  for (const s of sections) s.lessons = s.lessons.filter((l) => l.id !== lessonId);
  target.lessons.splice(at < 0 ? target.lessons.length : at, 0, lesson);
  return toLibrary(sections);
}

/** Move a lesson up (-1) or down (+1) within its category. */
export function nudgeLesson(lessons, library, lessonId, by) {
  const sections = librarySections(lessons, library);
  const s = sections.find((x) => x.lessons.some((l) => l.id === lessonId));
  const onto = s?.lessons[s.lessons.findIndex((l) => l.id === lessonId) + by];
  return onto ? placeLesson(lessons, library, lessonId, s.id, onto.id) : toLibrary(sections);
}
