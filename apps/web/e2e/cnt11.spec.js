import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// CNT-11: Where is it? on Hide-and-Seek House.
test.describe.configure({ timeout: 150_000 });

test("where is the ball? then find things by where they are in a room", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.goto("/play/go?unit=where-is-it&step=1&preview=1&learner=zawadi");
  for (const w of ["in", "on", "under"]) await expect(page.locator("main")).toContainText(w);
  await page.getByRole("button", { name: /Let's play/ }).click();

  // "Where is the ball?" with the position words as choices.
  await expect(page.getByText("Where is the ball?").first()).toBeVisible();
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "cnt11-where");
  await page.locator('[data-answer="yes"]').first().click();
  await expect(page.getByText(/The ball is (in|on|under) the (box|table)\./).first()).toBeVisible();

  // On to the room scene.
  const scene = page.locator('[data-scene="room"]');
  for (let i = 0; i < 20 && !(await scene.isVisible()); i++) {
    const yes = page.locator('[data-answer="yes"]').first();
    if (await yes.isVisible()) await yes.click();
    await page.getByRole("button", { name: /Next/ }).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(scene).toBeVisible();
  // A miss names what was tapped and says what to find.
  await page.getByRole("button", { name: "window", exact: true }).click();
  await expect(page.getByText(/That's a window\. Can you find the \w+ (in|on|under) the \w+\?/).first()).toBeVisible();
  await settled(page);
  await shot(page, testInfo, "cnt11-room");
  const n = await page.locator("[data-target]").count();
  for (let k = 1; k <= n; k++) {
    await page.locator('[data-hotspot][data-answer="yes"]').first().click();
    await expect(page.locator('[data-found="yes"]')).toHaveCount(k);
  }
  expect(page.errors).toEqual([]);
});
