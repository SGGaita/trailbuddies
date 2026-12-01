import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// CNT-06: 'My seasons' teaches the seasons of the family's country.
test.describe.configure({ timeout: 120_000 });

/** Set the family's country in the saved family (as signing in with that country would). */
async function setCountry(page, code) {
  await page.evaluate((c) => {
    const key = "trailbuddies-family-v3";
    const saved = JSON.parse(localStorage.getItem(key));
    saved.state.family = { ...saved.state.family, country: c };
    localStorage.setItem(key, JSON.stringify(saved));
  }, code);
}

const LESSON = "/play/go?unit=my-seasons&step=1&preview=1&learner=zawadi";

test("Kenya learns the long and short rains; the UK learns spring to winter", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.goto("/play");

  await setCountry(page, "KE");
  await page.goto(LESSON);
  await expect(page.locator("main")).toContainText(/long rains/i);
  await expect(page.locator("main")).not.toContainText(/autumn/i);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "cnt06-kenya");

  await setCountry(page, "GB");
  await page.goto(LESSON);
  await expect(page.locator("main")).toContainText(/spring/i);
  await expect(page.locator("main")).not.toContainText(/long rains/i);
  await settled(page);
  await shot(page, testInfo, "cnt06-uk");

  // The trail shows the unit on Weather Valley after the Seedling unit.
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/trail/weather?unit=my-seasons");
  await expect(page.locator('[data-banner="my-seasons"]')).toContainText("My seasons");
  expect(page.errors).toEqual([]);
});
