import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot } from "./helpers.js";

// MAP-04: a unit that needs a unit from another trail shows a signpost that takes you there.
test.describe.configure({ timeout: 120_000 });

test("Tell the time needs Numbers 11 to 20: the signpost says where to go and opens that unit", async ({ page }, testInfo) => {
  await demo(page);
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  // CNT-05: Day and night now opens the Time trail, so jump down to Tell the time.
  await page.goto("/play/trail/time?unit=tell-the-time");

  const banner = page.locator('[data-banner="tell-the-time"]');
  await expect(banner).toContainText("locked");
  const signpost = banner.locator('[data-signpost="numbers-11-20"]');
  await expect(signpost).toHaveText(/Visit Numbers Mountain first!/);
  await banner.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "map04-signpost");

  // Tapping the locked unit's stone: the buddy says where to go first.
  await page.locator('[data-unit="tell-the-time"]').first().click();
  await expect(page.getByText("Visit Numbers Mountain first!").filter({ visible: true }).last()).toBeVisible();

  // The signpost opens Numbers Mountain at that unit.
  await signpost.click();
  await expect(page).toHaveURL(/\/play\/trail\/numbers\?unit=numbers-11-20$/);
  await expect(page.locator('[data-banner="numbers-11-20"]')).toBeInViewport();
  await expect(page.locator('[data-banner="numbers-11-20"]')).toHaveClass(/glow/);
  await shot(page, testInfo, "map04-numbers");

  // Day and night (first on the trail, no cross-trail need) is open.
  await page.goto("/play/trail/time");
  await expect(page.locator('[data-banner="day-and-night"]')).not.toContainText("locked");
});
