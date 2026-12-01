import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// LES-21: find shapes in a busy town picture.
test.describe.configure({ timeout: 150_000 });

test("scene hunt: find each shape, a gentle miss says what was tapped, then the spot glows", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // hotspots mark the answer
  await page.goto("/play");
  await page.goto("/play/go?unit=shape-hunt-in-town&step=1&preview=1&learner=zawadi");
  await page.getByRole("button", { name: /Let's play/ }).click();

  // Answer the earlier questions until the town square shows.
  const scene = page.locator('[data-scene="town-square"]');
  for (let i = 0; i < 20 && !(await scene.isVisible()); i++) {
    const yes = page.locator('[data-answer="yes"]').first();
    if (await yes.isVisible()) await yes.click();
    await page.getByRole("button", { name: /Next/ }).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(scene).toBeVisible();
  await expect(scene.getByRole("img", { name: /cheerful town square/ })).toBeVisible();
  const targets = page.locator("[data-target]");
  await expect(targets).toHaveCount(3);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "les21-town");

  // Every hotspot is at least 44 px to tap.
  for (const box of await page.locator("[data-hotspot]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect())))
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(43.5);

  // A miss on the bench: the buddy says what it is and asks again; nothing is ticked.
  await page.getByRole("button", { name: "bench", exact: true }).click();
  await expect(page.getByText(/That's a bench\. Can you find an? \w+\?/).first()).toBeVisible();
  await expect(page.locator('[data-found="yes"]')).toHaveCount(0);
  // A second miss: the right spot glows.
  await page.getByRole("button", { name: "street lamp", exact: true }).click();
  await expect(page.locator('[data-hotspot][data-glow="yes"]').first()).toBeVisible();
  await settled(page);
  await shot(page, testInfo, "les21-glow");

  // Find all three; each one ticks its card.
  for (let n = 1; n <= 3; n++) {
    await page.locator('[data-hotspot][data-answer="yes"]').first().click();
    await expect(page.locator('[data-found="yes"]')).toHaveCount(n);
  }
  await expect(page.getByRole("button", { name: /Next/ })).toBeVisible();
  expect(page.errors).toEqual([]);
});
