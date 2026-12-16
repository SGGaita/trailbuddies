import { expect, test } from "@playwright/test";
import { ageFrom, bandForAge } from "@trailbuddies/domain";
import { demo, noSideScroll, passGate, settled, shot, watchErrors } from "./helpers.js";

// FAM-04: on the first visit after a birthday the buddy says happy birthday; a new age stage
// starts new subjects at that stage while started subjects keep theirs, and the family home
// says so.

const ZAWADI = { year: 2020, month: 6 }; // lib/seed.js

/** Midday on the 15th of Zawadi's birth month, in the first year she reaches a new stage. */
function nextStageDay(now = new Date()) {
  const band = bandForAge(ageFrom(ZAWADI, now));
  for (let y = now.getFullYear(); ; y++) {
    const d = new Date(y, ZAWADI.month - 1, 15, 12);
    if (d > now && bandForAge(ageFrom(ZAWADI, d)) !== band) return d;
  }
}

test.describe.configure({ timeout: 120_000 });

test("Zawadi's birthday: celebrated once, new stage for new subjects, started ones kept", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  // No birthday on a normal day.
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const day = nextStageDay();
  const age = ageFrom(ZAWADI, day);
  const band = bandForAge(age);
  const name = band[0].toUpperCase() + band.slice(1);
  await page.clock.setFixedTime(day);
  await page.goto("/play/map");
  const dialog = page.getByRole("dialog", { name: "Happy birthday, Zawadi!" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(`Welcome to the ${name} stage`);
  await expect(dialog.locator(`[data-new-stage="${band}"]`)).toContainText("already started stay just as they are");
  await noSideScroll(page);
  await shot(page, testInfo, "fam04-birthday");
  await dialog.getByRole("button", { name: "Thank you!" }).click();
  await expect(dialog).toHaveCount(0);
  await settled(page);

  // Once only.
  await page.goto("/play/map");
  await expect(page.getByRole("heading", { name: "Happy birthday, Zawadi!" })).toHaveCount(0);

  // The family home says what changed; Numbers (started) stays at its stage.
  await page.goto("/family");
  await passGate(page);
  await expect(page.locator('[data-birthday-note="zawadi"]')).toContainText(`Zawadi moved up to ${name}`);
  await shot(page, testInfo, "fam04-family-note");
  const bands = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("trailbuddies-family-v3") || "{}");
    return raw.state?.learners?.find((l) => l.id === "zawadi")?.bands || null;
  });
  expect(bands?.numbers).toBe(bandForAge(age - 1));
  expect(page.errors).toEqual([]);
});
