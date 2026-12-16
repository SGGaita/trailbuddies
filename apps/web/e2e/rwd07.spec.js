import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// RWD-07 Sticker albums: every pack shows exactly which stickers are inside before buying (no
// random draws); bought stickers fill the album in the treasure room; a full album is marked.

test.describe.configure({ timeout: 120_000 });

async function buyPack(page, name) {
  await page.getByRole("button", { name: `Look at ${name}` }).click();
  await page.getByRole("button", { name: /^Buy for/ }).click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("Joseph sees what's in a pack, fills the Ocean album and finishes it", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  await page.getByRole("button", { name: /Joseph/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);
  await page.goto("/play/more/shop?tab=stickers");
  await expect(page.getByRole("tab", { name: "Stickers" })).toHaveAttribute("aria-selected", "true");

  // Before buying: the card shows all four stickers, and the details name them.
  const card = page.getByRole("button", { name: "Look at Ocean pack 1" });
  await expect(card.locator("[data-sticker]")).toHaveCount(4);
  await card.click();
  await expect(page.locator("[data-pack-contents]")).toHaveText("Inside: Fish, Octopus, Whale, Crab");
  await noSideScroll(page);
  await shot(page, testInfo, "rwd07-pack");

  await buyPack(page, "Ocean pack 1");
  await page.getByRole("link", { name: "See my album" }).click();
  await expect(page).toHaveURL(/\/play\/more\/room#albums$/);
  const ocean = page.locator('[data-album="ocean"]');
  await expect(ocean.locator('[data-have="true"]')).toHaveCount(4);
  await expect(ocean.locator('[data-sticker="ocean-whale"]')).toHaveAttribute("data-have", "true");
  await expect(ocean.locator('[data-sticker="ocean-shark"]')).toHaveAttribute("data-have", "false");
  await expect(ocean).toContainText("4 of 12");

  // The other two packs finish the album.
  await page.goto("/play/more/shop?tab=stickers");
  await buyPack(page, "Ocean pack 2");
  await buyPack(page, "Ocean pack 3");
  await settled(page);
  await page.goto("/play/more/room#albums");
  await expect(ocean).toHaveAttribute("data-full", "true");
  await expect(ocean).toContainText("Album complete!");
  await expect(page.locator('[data-album="safari"]')).toContainText("0 of 12");
  await ocean.scrollIntoViewIfNeeded();
  await shot(page, testInfo, "rwd07-albums");
  expect(page.errors).toEqual([]);
});
