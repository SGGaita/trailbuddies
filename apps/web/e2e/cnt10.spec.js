import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// CNT-10: the Opposites unit on Opposite Bridge.
test.describe.configure({ timeout: 150_000 });

test("meet the pairs, tap the opposite, match opposites, true or false", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // steps mark their answers
  await page.goto("/play");
  await page.goto("/play/go?unit=opposites&step=1&preview=1&learner=zawadi");

  // The pairs are introduced together.
  const intro = page.locator("main");
  for (const w of ["big", "small", "long", "tall"]) await expect(intro).toContainText(w);
  await page.getByRole("button", { name: /Let's play/ }).click();

  const seen = { tap: false, match: false };
  for (let i = 0; i < 30; i++) {
    if (await page.getByRole("heading", { level: 1, name: /Lesson done|Well done/ }).isVisible()) break;
    const bubble = page.getByText(/What is the opposite of \w+\?/).first();
    if (!seen.tap && (await bubble.isVisible())) {
      seen.tap = true;
      await settled(page);
      await noSideScroll(page);
      await shot(page, testInfo, "cnt10-tap");
      await page.locator('[data-answer="yes"]').first().click();
      await expect(page.getByText(/are opposites!|The opposite of \w+ is \w+\./).first()).toBeVisible();
    }
    const left = page.locator('[data-side="l"]');
    if ((await left.count()) > 0 && (await left.first().isVisible())) {
      if (!seen.match) {
        seen.match = true;
        await settled(page);
        await shot(page, testInfo, "cnt10-match");
      }
      for (const id of await left.evaluateAll((els) => els.map((e) => e.getAttribute("data-pair")))) {
        await page.locator(`[data-side="l"][data-pair="${id}"]`).click();
        await page.locator(`[data-side="r"][data-pair="${id}"]`).click();
      }
    }
    const yes = page.locator('[data-answer="yes"]').first();
    if (await yes.isVisible().catch(() => false)) await yes.click().catch(() => {});
    await page.getByRole("button", { name: /Next/ }).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  expect(seen).toEqual({ tap: true, match: true });
  await expect(page.getByRole("heading", { level: 1, name: /Lesson done|Well done/ })).toBeVisible();
  expect(page.errors).toEqual([]);
});
