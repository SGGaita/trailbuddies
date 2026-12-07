import { checkList, checkOf, nextToCheck } from "./index.js";

const subjects = [
  { id: "numbers", units: [{ id: "a", has_content: true }, { id: "b", has_content: true }, { id: "planned", has_content: false }] },
  { id: "animals", units: [{ id: "c", has_content: true }, { id: "d", has_content: true }] },
];

describe("CMS-14 reviewing every unit one by one", () => {
  test("every unit starts to review; counts follow the checks", () => {
    const { units, counts } = checkList(subjects, { b: { state: "ok" }, c: { state: "changes" } });
    expect(units.map((u) => [u.id, u.check])).toEqual([["a", "to-review"], ["b", "ok"], ["c", "changes"], ["d", "to-review"]]);
    expect(counts).toEqual({ "to-review": 2, ok: 1, changes: 1, all: 4 });
    expect(checkOf({}, "x")).toBe("to-review");
  });

  test("next goes through the trails in order and wraps round", () => {
    const { units } = checkList(subjects, { b: { state: "ok" } });
    expect(nextToCheck(units)?.id).toBe("a");
    expect(nextToCheck(units, "a")?.id).toBe("c");
    expect(nextToCheck(units, "d")?.id).toBe("a");
    const done = checkList(subjects, { a: { state: "ok" }, b: { state: "ok" }, c: { state: "ok" }, d: { state: "changes" } }).units;
    expect(nextToCheck(done, "a")).toBeNull();
  });
});
