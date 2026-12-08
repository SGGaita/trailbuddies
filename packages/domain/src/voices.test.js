import { findLines, gapsIn, recordingState, voiceLines, wordsHash } from "./index.js";

const scripts = {
  all: { events: { "lesson.correct": ["Yes!", "Well done!"], "badge.new": ["You earned the {badge} badge!"], hello: ["Hello!"] } },
  zip: { events: { hello: ["Zoom! Hello!"] } },
};
const units = [{ id: "farm", title: "Farm animals", items: [{ id: "cow", label: "cow", fact: "A cow says moo.", clue: "I say moo." }, { id: "hen", label: "hen", say: "chicken" }] }];
const screens = { "trail.allDone": "You've done them all!", "stretch.done": "Back to learning!" };

describe("CMS-09 every spoken line in one list", () => {
  const lines = voiceLines({ scripts, units, screens });

  test("buddy lines (shared and own), words, facts, clues and screen lines, with stable ids", () => {
    const ids = lines.map((l) => l.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "buddy/lesson.correct/0", "buddy/lesson.correct/1", "buddy/badge.new/0", "buddy/hello/0", "buddy.zip/hello/0",
        "word/farm/cow", "fact/farm/cow", "clue/farm/cow", "word/farm/hen", "screen/trail.allDone", "screen/stretch.done",
      ]),
    );
    expect(lines.find((l) => l.id === "word/farm/hen").text).toBe("chicken");
    // Zip has his own hello, so the shared hello is for the other three.
    expect(lines.find((l) => l.id === "buddy/hello/0").buddies).toEqual(["tumi", "jumbo", "kiki"]);
    expect(lines.find((l) => l.id === "buddy.zip/hello/0").buddies).toEqual(["zip"]);
  });

  test("lines with a gap need the word recorded too", () => {
    expect(gapsIn("You earned the {badge} badge!")).toEqual(["badge"]);
    expect(lines.find((l) => l.id === "buddy/badge.new/0").gaps).toEqual(["badge"]);
    expect(findLines(lines, { filter: "gaps" }).shown.map((l) => l.id)).toEqual(["buddy/badge.new/0"]);
  });

  test("recorded, out of date or missing for each buddy; filter and search with counts", () => {
    const recordings = {
      "buddy/lesson.correct/0": { tumi: { hash: wordsHash("Yes!") }, kiki: { hash: wordsHash("Yes!") } },
      "word/farm/cow": { tumi: { hash: wordsHash("a cow") } }, // recorded for older words
    };
    const yes = lines.find((l) => l.id === "buddy/lesson.correct/0");
    expect(recordingState(yes, "tumi", recordings)).toBe("yes");
    expect(recordingState(yes, "zip", recordings)).toBe("no");
    expect(recordingState(lines.find((l) => l.id === "word/farm/cow"), "tumi", recordings)).toBe("old");
    expect(recordingState(lines.find((l) => l.id === "buddy.zip/hello/0"), "tumi", recordings)).toBe("na");

    const { shown, counts } = findLines(lines, { filter: "missing:tumi", recordings });
    expect(shown.map((l) => l.id)).not.toContain("buddy/lesson.correct/0");
    expect(shown.map((l) => l.id)).toContain("word/farm/cow");
    expect(counts.tumi.recorded).toBe(1);
    expect(counts.tumi.total).toBe(lines.filter((l) => l.buddies.includes("tumi")).length);
    expect(findLines(lines, { q: "moo" }).shown.map((l) => l.id)).toEqual(["fact/farm/cow", "clue/farm/cow"]);
  });
});
