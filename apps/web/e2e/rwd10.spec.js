import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// RWD-10 Game unlocks and trail decorations: buy the space card backs, pick them when Memory flip
// starts; buy trail flowers and they line the path. Both choices are saved on the learner.

test.describe.configure({ timeout: 120_000 });

async function buy(page, name) {
  await page.getByRole("button", { name: `Look at ${name}` }).click();
  await page.getByRole("button", { name: /^Buy for/ }).click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("Zawadi buys space cards for memory and flowers for her trails", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);

  // Nothing bought: the game has no card picker, the trail no decorations.
  await page.goto("/play/game/memory/counting-1-5");
  await expect(page.getByRole("button", { name: "Hidden card" }).first()).toHaveAttribute("data-back", "plain");
  await expect(page.locator("[data-card-back]")).toHaveCount(0);

  await page.goto("/play/more/shop?tab=looks");
  await expect(page.getByRole("tab", { name: "Games & trails" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /^Look at/ })).toHaveCount(8);
  await buy(page, "Space cards");
  await expect(page.getByRole("button", { name: "Look at Space cards" })).toContainText("Using");
  await buy(page, "Trail flowers");
  await expect(page.getByText("Trail flowers: all yours!")).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop using it" })).toBeVisible();
  await noSideScroll(page);
  await shot(page, testInfo, "rwd10-shop");
  await settled(page);

  // Scenario 1: starting memory, she can pick the space card backs (or the plain ones).
  await page.goto("/play/game/memory/counting-1-5");
  const picker = page.getByRole("group", { name: "Pick your cards" });
  const card = page.getByRole("button", { name: "Hidden card" }).first();
  await expect(card).toHaveAttribute("data-back", "cards-space");
  await picker.getByRole("button", { name: "Plain cards" }).click();
  await expect(card).toHaveAttribute("data-back", "plain");
  await picker.getByRole("button", { name: "Space cards" }).click();
  await expect(card).toHaveAttribute("data-back", "cards-space");
  await expect(picker.getByRole("button")).toHaveCount(2); // only what she owns
  await card.click();
  await noSideScroll(page);
  await shot(page, testInfo, "rwd10-memory");
  await settled(page);

  // The flowers line every trail, and never take a tap from a stone.
  await page.goto("/play/trail/numbers");
  const flowers = page.locator('[data-decoration="trail-flowers"]');
  await expect(flowers.first()).toBeVisible();
  await noSideScroll(page);
  await shot(page, testInfo, "rwd10-trail");

  // Taken off in the shop: the path is plain again, the cards stay.
  await page.goto("/play/more/shop?tab=looks");
  await page.getByRole("button", { name: "Look at Trail flowers" }).click();
  await page.getByRole("button", { name: "Stop using it" }).click();
  await expect(page.getByRole("button", { name: "Use it", exact: true })).toBeVisible();
  await settled(page);
  await page.goto("/play/trail/numbers");
  await expect(page.locator("button[data-unit]").first()).toBeVisible();
  await expect(flowers).toHaveCount(0);
  expect(page.errors).toEqual([]);
});
