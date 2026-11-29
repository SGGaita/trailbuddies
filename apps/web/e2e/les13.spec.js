import { expect, test } from "@playwright/test";
import { clockStep, demo, noSideScroll, settled, shot } from "./helpers.js";

// LES-13: drag the clock hands to show a time; the long hand snaps to 5 minutes, Done checks it.
test.describe.configure({ timeout: 120_000 });

/** Answer whatever step is showing (choice tiles, clock) and move on. */
async function playOn(page) {
  const yes = page.locator('[data-answer="yes"]');
  if (await yes.isVisible()) await yes.click();
  else if (await clockStep(page)) {
    /* set and checked */
  }
  await page
    .getByRole("button", { name: /Next|Let's play/ })
    .first()
    .click({ timeout: 2500 })
    .catch(() => {});
  await page.waitForTimeout(250);
}

test("set the clock: dragging snaps the long hand, a wrong time says which hand, the right one finishes", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // exercises mark their answers
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/lesson/clocks-and-my-day/4"); // "Set the clock"
  const face = page.locator("[data-clock]");
  for (let i = 0; i < 12 && !(await face.isVisible()); i++) await playOn(page);
  await expect(face).toBeVisible();
  await expect(page.getByText(/^Show .+!$/)).toBeVisible();
  await expect(face).toHaveAttribute("data-set", "12:00");
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "les13-clock");

  // Drag the long hand from 12 round to about 32 minutes: it snaps to half past.
  const b = await face.boundingBox();
  const at = (deg, r) => [b.x + b.width * (0.5 + (r / 200) * Math.sin((deg * Math.PI) / 180)), b.y + b.height * (0.5 - (r / 200) * Math.cos((deg * Math.PI) / 180))];
  await page.mouse.move(...at(0, 58));
  await page.mouse.down();
  for (const deg of [40, 90, 140, 192]) await page.mouse.move(...at(deg, 76), { steps: 3 });
  await page.mouse.up();
  await expect(face).toHaveAttribute("data-set", "12:30");
  await expect(face).toHaveAccessibleName("Clock showing 12:30");

  // The short hand moves on with the buttons too.
  await page.getByRole("button", { name: "Short hand forward one hour" }).click();
  await expect(face).toHaveAttribute("data-set", "1:30");

  // 1:30 isn't in this lesson: Done says which hand to look at.
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText(/Look at the long hand\.|Nearly! Now check the short hand\./)).toBeVisible();
  await shot(page, testInfo, "les13-retry");

  // Setting the asked time finishes the step; play on to the end.
  await clockStep(page);
  for (let i = 0; i < 16 && !(await page.getByRole("heading", { level: 1, name: /Lesson done!/ }).isVisible()); i++) await playOn(page);
  await expect(page.getByRole("heading", { level: 1, name: /Lesson done!/ })).toBeVisible();
});
