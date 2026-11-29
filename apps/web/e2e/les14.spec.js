import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot } from "./helpers.js";

// LES-14: the buddy makes a claim; the child decides if it's true, then hears why.
test.describe.configure({ timeout: 120_000 });

test("true or false: a wrong thumb is a gentle retry, the right one gives the reason", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // exercises mark their answers
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/lesson/where-animals-live/3"); // "In the air": its last step is true or false
  const notTrue = page.getByRole("button", { name: "Not true" });
  // Clicks give up after 3 s: a step can move on mid-click (then the loop just looks again).
  for (let i = 0; i < 40 && !(await notTrue.isVisible()); i++) {
    const go = page.getByRole("button", { name: "Let's play!" });
    const yes = page.locator('[data-answer="yes"]');
    if (await go.isVisible()) await go.click({ timeout: 3000 }).catch(() => {});
    else if (await yes.first().isVisible()) await yes.first().click({ timeout: 3000 }).catch(() => {});
    else if (await page.locator("[data-item]").first().isVisible()) {
      for (const [id, bin] of await page.locator("[data-item]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-item"), e.getAttribute("data-bin")]))) {
        await page.locator(`[data-item="${id}"]`).click({ timeout: 3000 }).catch(() => {});
        await page.locator(`[data-binid="${bin}"]`).click({ timeout: 3000 }).catch(() => {});
      }
    } else if (await page.locator('[data-side="l"]').first().isVisible()) {
      for (const id of await page.locator('[data-side="l"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-pair")))) {
        await page.locator(`[data-side="l"][data-pair="${id}"]`).click({ timeout: 3000 }).catch(() => {});
        await page.locator(`[data-side="r"][data-pair="${id}"]`).click({ timeout: 3000 }).catch(() => {});
      }
    }
    await page.waitForTimeout(400);
  }
  await expect(notTrue).toBeVisible();
  await expect(page.getByRole("button", { name: "True", exact: true })).toBeVisible();
  await expect(page.getByText(/^“.+!”$/)).toBeVisible();
  await expect(page.getByText("Is that true?").first()).toBeVisible();
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "les14-claim");

  // The wrong thumb: nothing is explained yet.
  await page.locator('[data-answer="no"]').click();
  const why = page.getByText(/true! \w/).first();
  await expect(why).toBeHidden();

  // The right thumb: the reason shows (and the buddy says it).
  await page.locator('[data-answer="yes"]').click();
  await expect(why).toBeVisible();
  await shot(page, testInfo, "les14-why");
  await expect(page.getByRole("heading", { level: 1, name: /Lesson done!/ })).toBeVisible({ timeout: 10_000 });
});
