import { addCategory, categoryProblem, deleteCategory, librarySections, LIBRARY_LIMITS, moveCategory, nudgeLesson, placeLesson, renameCategory } from "./library.js";

const lessons = ["a", "b", "c", "d"].map((id) => ({ id }));
const shape = (lib, ls = lessons) => librarySections(ls, lib).map((s) => [s.name, s.lessons.map((l) => l.id).join("")]);

test("BLD-13: without categories, lessons are newest first as before", () => {
  expect(shape(undefined)).toEqual([["", "dcba"]]);
  expect(shape(null)).toEqual([["", "dcba"]]);
});

test("BLD-13 scenario 1: lessons go into Term 1 and keep their order", () => {
  let lib = addCategory(lessons, null, { id: "t1", name: "  Term   1 " });
  lib = placeLesson(lessons, lib, "b", "t1");
  lib = placeLesson(lessons, lib, "d", "t1");
  lib = placeLesson(lessons, lib, "a", "t1", "d"); // dropped on d: takes its place
  expect(shape(lib)).toEqual([["Term 1", "bad"], ["", "c"]]);
  // One category at a time, and saving what's stored changes nothing.
  expect(shape(placeLesson(lessons, lib, "b", null))).toEqual([["Term 1", "ad"], ["", "cb"]]);
  expect(shape(JSON.parse(JSON.stringify(lib)))).toEqual(shape(lib));
});

test("dropping on a lesson takes its place, both up and down the list", () => {
  expect(shape(placeLesson(lessons, null, "d", null, "b"))).toEqual([["", "cbda"]]);
  expect(shape(placeLesson(lessons, null, "a", null, "c"))).toEqual([["", "dacb"]]);
  expect(shape(placeLesson(lessons, null, "a", null, "a"))).toEqual([["", "dcba"]]);
  expect(shape(nudgeLesson(lessons, null, "c", 1))).toEqual([["", "dbca"]]);
  expect(shape(nudgeLesson(lessons, null, "c", -1))).toEqual([["", "cdba"]]);
  expect(shape(nudgeLesson(lessons, null, "d", -1))).toEqual([["", "dcba"]]);
});

test("deleting a category keeps its lessons; new and deleted lessons sort themselves out", () => {
  let lib = addCategory(lessons, null, { id: "t1", name: "Term 1" });
  lib = placeLesson(lessons, lib, "a", "t1");
  expect(shape(deleteCategory(lessons, lib, "t1"))).toEqual([["", "adcb"]]);
  // e is new, a was deleted.
  expect(shape(lib, [...lessons.slice(1), { id: "e" }])).toEqual([["Term 1", ""], ["", "edcb"]]);
  // The same lesson twice (two devices' edits): the first place counts.
  expect(shape({ categories: [{ id: "x", name: "X", lessons: ["a"] }, { id: "y", name: "Y", lessons: ["a", "b"] }], loose: [] })).toEqual([["X", "a"], ["Y", "b"], ["", "dc"]]);
});

test("category names: not blank, not twice, at most 20", () => {
  const lib = addCategory(lessons, addCategory(lessons, null, { id: "1", name: "Term 1" }), { id: "2", name: "Term 2" });
  expect(categoryProblem(lib, " ")).toBe("empty");
  expect(categoryProblem(lib, "term 1")).toBe("taken");
  expect(categoryProblem(lib, "TERM 1", "1")).toBeNull();
  expect(renameCategory(lessons, lib, "2", "Term 1")).toEqual(lib);
  expect(shape(renameCategory(lessons, lib, "2", "Holidays"))[1][0]).toBe("Holidays");
  expect(shape(moveCategory(lessons, lib, "2", -1)).map(([n]) => n)).toEqual(["Term 2", "Term 1", ""]);
  expect(moveCategory(lessons, lib, "2", 1)).toEqual(lib);
  const full = { categories: Array.from({ length: LIBRARY_LIMITS.categories }, (_, i) => ({ id: `${i}`, name: `C${i}`, lessons: [] })), loose: [] };
  expect(categoryProblem(full, "One more")).toBe("full");
});
