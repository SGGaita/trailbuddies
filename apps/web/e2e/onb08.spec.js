import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, shot, watchErrors } from "./helpers.js";

// ONB-08: "Add me too" adds an adult learner with no birth date, the study-partner buddy tone
// and the calm Deep Navy look.

test.describe.configure({ timeout: 120_000 });

test("a grown-up adds themselves from Settings and learns as an adult", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  await page.goto("/family/settings");
  await passGate(page);
  await page.getByRole("link", { name: "Add me too" }).click();
  await passGate(page);
  await expect(page).toHaveURL(/\/start\/learners\?me=1/);
  // No birth date for an adult: the month and year boxes are replaced by a note.
  await expect(page.getByText("Adult learner (18 or over), no birth date needed")).toBeVisible();
  await expect(page.getByLabel("Birth year")).toHaveCount(0);
  await page.getByLabel("First name or nickname").fill("Wanjiru");
  await noSideScroll(page);
  await shot(page, testInfo, "onb08-add-me");
  await page.getByRole("button", { name: "Add me as a learner" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Wanjiru" });
  await expect(row.getByText("Adult learner")).toBeVisible();

  // On "Who's playing today?" the same card, marked Adult learner.
  await page.goto("/play");
  const card = page.getByRole("button", { name: /Wanjiru/ });
  await expect(card).toContainText("Adult learner");
  await card.click();
  // A new learner picks a buddy first (an adult can make it quiet here).
  await page.getByRole("button", { name: "Pick Zip" }).click();
  await page.getByRole("dialog").getByRole("button").last().click();
  await expect(page).toHaveURL(/\/play\/map$/);
  // Adults start in the Deep Navy look (nobody picked Light or Dark on this device) …
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // … and the buddy talks like a study partner.
  await expect(page.getByText(/study partner|Good to see you|Welcome back/).first()).toBeVisible();
  await shot(page, testInfo, "onb08-adult-map");
  // Back on the picker, the children's look returns.
  await page.goto("/play");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(page.errors).toEqual([]);
});

test("adding me too during sign-up needs no birth date, but a child still does", async ({ page }) => {
  await demo(page);
  await page.goto("/start/learners");
  await passGate(page);
  await page.getByRole("button", { name: "Add me too" }).click();
  await expect(page.getByLabel("Birth year")).toHaveCount(0);
  await page.getByRole("button", { name: "Add a child's birth date instead" }).click();
  await expect(page.getByLabel("Birth year")).toBeVisible();
});
