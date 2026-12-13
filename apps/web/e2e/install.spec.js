import { expect, test } from "@playwright/test";
import { demo, noSideScroll, shot, watchErrors } from "./helpers.js";

// The picker's header shows the wordmark; "Install app" uses the browser's prompt where there
// is one, and shows the Add to Home Screen steps on iPhone and iPad.

test("install app from the profile picker (browser prompt)", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.goto("/play");
  await expect(page.locator('[data-brand="wordmark-text"]').first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Install app" })).toHaveCount(0); // nothing to offer yet
  // The browser says the app can be installed.
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = () => (window.__prompted = true);
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(e);
  });
  const btn = page.getByRole("button", { name: "Install app" });
  await expect(btn).toBeVisible();
  await noSideScroll(page);
  await shot(page, testInfo, "install-picker");
  await btn.click();
  await expect.poll(() => page.evaluate(() => window.__prompted)).toBe(true);
  await expect(btn).toHaveCount(0); // installed: the button goes
  expect(page.errors).toEqual([]);
});

test.describe("on an iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
  test("install shows the Add to Home Screen steps", async ({ page }, testInfo) => {
    await demo(page);
    await page.goto("/play");
    await page.getByRole("button", { name: "Install app" }).click();
    const dlg = page.getByRole("dialog", { name: "Add Trailbuddies to your home screen" });
    await expect(dlg).toContainText("Add to Home Screen");
    await shot(page, testInfo, "install-ios");
    await dlg.getByRole("button", { name: "Got it" }).click();
    await expect(dlg).toHaveCount(0);
  });
});
