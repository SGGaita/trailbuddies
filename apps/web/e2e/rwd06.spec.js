import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// RWD-06 Treasure room: buy room things in the shop, then tap (or drag) them into spots;
// wallpaper and floors change the whole room. The layout is saved on the learner.

test.describe.configure({ timeout: 120_000 });

async function buy(page, name) {
  await page.getByRole("button", { name: `Look at ${name}` }).click();
  await page.getByRole("button", { name: /^Buy for/ }).click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("Zawadi decorates her buddy's room", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);

  // An empty room points to the shop.
  await page.goto("/play/more/room");
  await expect(page.getByRole("heading", { name: "Treasure room" }).first()).toBeVisible();
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await page.getByRole("link", { name: "Shop for room things" }).click();
  await expect(page.getByRole("tab", { name: "Room" })).toHaveAttribute("aria-selected", "true");
  // Zawadi has 110 treasures: a rug (30) and stripy wallpaper (40).
  await buy(page, "Rug");
  await buy(page, "Stripy wallpaper");
  await page.getByRole("button", { name: "Look at Rug" }).click();
  await page.getByRole("link", { name: "Put it in my room" }).click();
  await expect(page).toHaveURL(/\/play\/more\/room$/);

  // Tap a thing, then a spot: only spots it fits light up (the rug goes on the floor).
  const room = page.locator("[data-room]");
  await page.locator('[data-room-thing="rug"]').click();
  await expect(page.locator('[data-room-thing="rug"]')).toHaveAttribute("aria-pressed", "true");
  await room.locator('[data-spot="0"]').click(); // a wall spot: not for a rug
  await expect(room.locator('[data-spot="0"]')).toHaveAttribute("data-thing", "");
  await room.locator('[data-spot="3"]').click();
  await expect(room.locator('[data-spot="3"]')).toHaveAttribute("data-thing", "rug");

  // Wallpaper changes the whole room.
  await page.locator('[data-room-thing="wall-stripes"]').click();
  await expect(room).toHaveAttribute("data-wallpaper", "wall-stripes");

  // Drag the rug to another floor spot.
  const from = await room.locator('[data-spot="3"]').boundingBox();
  const to = await room.locator('[data-spot="4"]').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 20, from.y + from.height / 2, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(room.locator('[data-spot="4"]')).toHaveAttribute("data-thing", "rug");
  await expect(room.locator('[data-spot="3"]')).toHaveAttribute("data-thing", "");
  await noSideScroll(page);
  await shot(page, testInfo, "rwd06-room");

  // Saved: still there after a reload; tapping a placed thing takes it back.
  await settled(page);
  await page.reload();
  await expect(room.locator('[data-spot="4"]')).toHaveAttribute("data-thing", "rug");
  await expect(room).toHaveAttribute("data-wallpaper", "wall-stripes");
  await room.locator('[data-spot="4"]').click();
  await expect(room.locator('[data-spot="4"]')).toHaveAttribute("data-thing", "");
  await expect(page.locator('[data-room-thing="rug"]')).not.toContainText("In the room");
  expect(page.errors).toEqual([]);
});
