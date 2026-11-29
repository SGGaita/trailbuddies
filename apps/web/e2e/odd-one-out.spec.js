import { expect, test } from "@playwright/test";
import { demo, shot } from "./helpers.js";

// "Which one is different?" always shows at least three, even after the hints (Steve, 29 Nov 2026).
test.describe.configure({ timeout: 120_000 });

test("odd one out keeps three choices after two misses; the answer glows instead", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/lesson/where-animals-live/3"); // In the air: its third step is odd one out

  const ask = page.getByText("Which one is different?").first();
  // Clicks give up after 3 s: a step can move on mid-click (then the loop just looks again).
  for (let i = 0; i < 30 && !(await ask.isVisible()); i++) {
    const go = page.getByRole("button", { name: "Let's play!" });
    const yes = page.locator('[data-answer="yes"]');
    if (await go.isVisible()) await go.click({ timeout: 3000 }).catch(() => {});
    else if (await yes.first().isVisible()) await yes.first().click({ timeout: 3000 }).catch(() => {});
    else if (await page.locator("[data-item]").first().isVisible())
      for (const [id, bin] of await page.locator("[data-item]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-item"), e.getAttribute("data-bin")]))) {
        await page.locator(`[data-item="${id}"]`).click({ timeout: 3000 }).catch(() => {});
        await page.locator(`[data-binid="${bin}"]`).click({ timeout: 3000 }).catch(() => {});
      }
    await page.waitForTimeout(400);
  }
  await expect(ask).toBeVisible();
  const choices = page.locator("[data-answer]");
  const n = await choices.count();
  expect(n).toBeGreaterThanOrEqual(3);

  // Two wrong taps: one card may go when there are four, but never below three.
  for (let k = 0; k < 2; k++) {
    await page.locator('[data-answer="no"]').first().click();
    await page.waitForTimeout(700);
  }
  await expect(page.locator("[data-answer]").filter({ visible: true })).toHaveCount(n > 3 ? n - 1 : 3);
  // A third miss can't take any more away.
  if (n > 3) {
    await page.locator('[data-answer="no"]').filter({ visible: true }).first().click();
    await page.waitForTimeout(700);
    await expect(page.locator("[data-answer]").filter({ visible: true })).toHaveCount(3);
  }
  await shot(page, testInfo, "odd-one-out-hint");
  await page.locator('[data-answer="yes"]').click();
  await expect(page.getByText(/lives (on the land|in the water|in the air)/).first()).toBeVisible();
});
