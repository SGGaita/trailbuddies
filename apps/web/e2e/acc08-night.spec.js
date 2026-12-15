import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, shot, watchErrors } from "./helpers.js";

// ACC-08 night mode: a grown-up picks Light, Dark or Device in Settings; the whole device follows,
// children's screens included, and the choice survives a reload.

const NAVY = "rgb(15, 36, 64)";
const bodyBg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe.configure({ timeout: 120_000 });

test("a grown-up turns on dark mode and every area follows", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.goto("/family/settings");
  await passGate(page);
  const group = page.getByRole("group", { name: "Light or dark" });
  await expect(group).toBeVisible();
  await group.getByRole("button", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => bodyBg(page)).toBe(NAVY);
  await shot(page, testInfo, "night-settings");

  // Kept after a reload, and the children's screens follow.
  await page.goto("/play");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await shot(page, testInfo, "night-picker");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);
  for (const [url, name, gate] of [
    ["/play/map", "night-map"],
    ["/play/trail/numbers", "night-trail"],
    ["/play/lesson/counting-1-5/1", "night-lesson"],
    ["/play/more/games", "night-games"],
    ["/play/more/shop", "night-shop"],
    ["/play/more/room", "night-room"],
    ["/play/more/badges", "night-badges"],
    ["/family", "night-family", true],
    ["/start", "night-start"],
  ]) {
    await page.goto(url);
    if (gate) await passGate(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect.poll(() => bodyBg(page)).toBe(NAVY);
    await noSideScroll(page);
    await shot(page, testInfo, name);
  }

  expect(page.errors).toEqual([]);
});

test("Device follows the phone or computer's dark setting", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  await ctx.addInitScript(() => localStorage.setItem("tb-theme", "system"));
  const page = await ctx.newPage();
  await page.goto("/start");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => bodyBg(page)).toBe(NAVY);
  await ctx.close();
});

test("without a choice the app stays light, even on a dark device", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("/start");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await ctx.close();
});
