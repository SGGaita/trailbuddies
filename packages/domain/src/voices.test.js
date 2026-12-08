import { SOUND_SLOTS, audioPlan, encodeWav, findLines, gapsIn, loudness, recordingState, soundFor, soundProblem, trimQuiet, voiceFileProblem, voiceIndex, voiceKey, voiceLines, wordsHash } from "./index.js";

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

describe("CMS-10 recordings", () => {
  test("only MP3, M4A, WAV, OGG or WebM audio up to 2 MB can be tried", () => {
    expect(voiceFileProblem({ name: "yes.mp3", type: "audio/mpeg", size: 50_000 })).toBeNull();
    expect(voiceFileProblem({ name: "yes.m4a", type: "", size: 50_000 })).toBeNull();
    expect(voiceFileProblem({ name: "yes.flac", type: "audio/flac", size: 50_000 })).toBe("type");
    expect(voiceFileProblem({ name: "yes.wav", type: "audio/wav", size: 2_500_000 })).toBe("size");
  });

  test("a plain mono WAV with only the sound", () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -1, 2]), 22050);
    const text = (a, b) => String.fromCharCode(...wav.slice(a, b));
    expect([text(0, 4), text(8, 12), text(12, 16), text(36, 40)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
    const v = new DataView(wav.buffer);
    expect([v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true), v.getUint32(40, true)]).toEqual([1, 22050, 16, 8]);
    expect([v.getInt16(46, true), v.getInt16(48, true), v.getInt16(50, true)]).toEqual([16383, -32768, 32767]);
  });

  test("quiet ends are trimmed, with a short pad", () => {
    const rate = 100;
    const s = new Float32Array(300);
    s.fill(0.5, 100, 200);
    const out = trimQuiet(s, rate);
    expect(out.length).toBe(100 + 2 * 8);
  });
});

describe("CMS-11 sound effects", () => {
  const tone = (amp, seconds, rate = 8000) => Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => amp * Math.sin((2 * Math.PI * 440 * i) / rate));

  test("every slot, built-in until an upload replaces it", () => {
    expect(SOUND_SLOTS).toEqual(expect.arrayContaining(["right", "miss", "done", "trophy", "badge", "unlock", "treasure", "tap", "game-start", "game-win"]));
    expect(soundFor({}, "miss")).toEqual({ kind: "built-in" });
    expect(soundFor({ miss: { asset: "A1" } }, "miss")).toEqual({ kind: "upload", asset: "A1" });
  });

  test("kind sounds only: short and not too loud", () => {
    const soft = loudness(tone(0.2, 1), 8000);
    expect(soft.loudestDb).toBeCloseTo(-17, 0);
    expect(soundProblem({ seconds: 1, ...soft })).toBeNull();
    expect(soundProblem({ seconds: 1, ...loudness(tone(0.9, 1), 8000) })).toBe("loud");
    expect(soundProblem({ seconds: 3.5, ...soft })).toBe("long");
    expect(loudness(new Float32Array(10), 8000).peakDb).toBe(-120);
  });
});

describe("CMS-12 recordings and sounds on the device", () => {
  const lines = voiceLines({ scripts, units, screens });

  test("speak finds a buddy's recording by its words; old words and gap lines use the device voice", () => {
    const rec = {
      "buddy/lesson.correct/0": { asset: "A1", hash: wordsHash("Yes!") },
      "word/farm/cow": { asset: "A2", hash: wordsHash("a cow") }, // older words
      "buddy/badge.new/0": { asset: "A3", hash: wordsHash("You earned the {badge} badge!") },
    };
    const index = voiceIndex(lines, rec);
    expect(index.get(voiceKey("  yes! "))).toBe("A1");
    expect(index.has(voiceKey("cow"))).toBe(false);
    expect(index.size).toBe(1);
  });

  test("a device keeps its sounds and its buddies' lines for the subjects it keeps", () => {
    const voices = {
      tumi: { "buddy/hello/0": { asset: "T1", seconds: 1 }, "word/farm/cow": { asset: "T2", seconds: 0.5 }, "word/space/moon": { asset: "T3", seconds: 0.6 } },
      zip: { "buddy/hello/0": { asset: "Z1", seconds: 1 } },
    };
    const plan = audioPlan({
      voices,
      sounds: { miss: { asset: "S1" } },
      buddies: ["tumi"],
      unitSubject: (u) => ({ farm: "animals", space: "space" })[u],
      subjects: ["animals"],
      have: ["T1", "OLD"],
    });
    expect(plan.want.sort()).toEqual(["S1", "T1", "T2"]);
    expect(plan.fetch.sort()).toEqual(["S1", "T2"]);
    expect(plan.drop).toEqual(["OLD"]);
    expect(plan.seconds).toBe(1.5);
  });
});
