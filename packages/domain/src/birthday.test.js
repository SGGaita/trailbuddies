import { birthdayNews, birthdayNotes, BIRTHDAY_EVENT } from "./birthday.js";

const zawadi = { id: "z", birth: { year: 2020, month: 6 }, bands: {} };
const played = (at) => ({ type: "lesson_completed", learnerId: "z", at, data: {} });

test("FAM-04: a birthday into a new stage keeps started subjects where they are", () => {
  // First played at 6 (Sprout), now 7 (Explorer).
  const events = [played("2026-03-01T10:00:00Z")];
  const news = birthdayNews(zawadi, events, ["numbers", "language"], new Date("2027-06-02T09:00:00Z"));
  expect(news).toEqual({
    age: 7,
    band: "explorer",
    previousBand: "sprout",
    newStage: true,
    pin: { numbers: "sprout", language: "sprout" },
  });
  // A subject a grown-up already set isn't touched.
  const set = birthdayNews({ ...zawadi, bands: { numbers: "explorer" } }, events, ["numbers"], new Date("2027-06-02"));
  expect(set.pin).toEqual({});
});

test("FAM-04: every birthday is celebrated once; a plain birthday pins nothing", () => {
  const events = [played("2025-01-10T10:00:00Z")]; // first played at 4 (seedling)
  const news = birthdayNews(zawadi, events, ["numbers"], new Date("2025-06-05"));
  expect(news).toMatchObject({ age: 5, newStage: true });
  const after = [...events, { type: BIRTHDAY_EVENT, learnerId: "z", at: "2025-06-05T08:00:00Z", data: { age: 5 } }];
  expect(birthdayNews(zawadi, after, ["numbers"], new Date("2025-07-01"))).toBeNull();
  // At 6 (still Sprout): a birthday, no stage change.
  const six = birthdayNews(zawadi, after, ["numbers"], new Date("2026-06-03"));
  expect(six).toMatchObject({ age: 6, band: "sprout", newStage: false, pin: {} });
});

test("FAM-04: no celebration for a brand-new profile, before the birthday, or for an adult with no birth date", () => {
  expect(birthdayNews(zawadi, [], [], new Date("2027-06-02"))).toBeNull();
  expect(birthdayNews(zawadi, [played("2026-07-01T00:00:00Z")], [], new Date("2027-05-20"))).toBeNull();
  expect(birthdayNews({ id: "g", birth: null }, [{ ...played("2020-01-01"), learnerId: "g" }], [], new Date())).toBeNull();
});

test("FAM-04: the family home mentions stage changes for two weeks", () => {
  const ev = { type: BIRTHDAY_EVENT, learnerId: "z", at: "2027-06-02T09:00:00Z", data: { age: 7, band: "explorer", newStage: true } };
  const plain = { type: BIRTHDAY_EVENT, learnerId: "a", at: "2027-06-02T09:00:00Z", data: { age: 4, band: "seedling", newStage: false } };
  const kids = [{ id: "z", name: "Zawadi" }, { id: "a", name: "Amani" }];
  expect(birthdayNotes(kids, [ev, plain], new Date("2027-06-10"))).toEqual([
    { learnerId: "z", name: "Zawadi", band: "explorer", at: ev.at },
  ]);
  expect(birthdayNotes(kids, [ev], new Date("2027-06-30"))).toEqual([]);
});
