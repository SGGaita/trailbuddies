import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, shot } from "./helpers.js";

// ADP-06: a learner can sit at a higher band in one subject; every other subject keeps the age band.
test.describe.configure({ timeout: 120_000 });

test("a band for one subject: Numbers moves up, other subjects stay at the age band", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/family/settings");
  await passGate(page);
  const zawadi = page.getByRole("group", { name: "Subject levels for Zawadi" });
  // Zawadi is 6: Sprout. Numbers and Animals both start at level 2.
  await expect(page.getByText(/Numbers: Now: Level 2/).first()).toBeVisible();
  await zawadi.getByRole("combobox", { name: "Numbers band" }).click();
  await expect(page.getByRole("option", { name: "Sprout (age)" })).toBeVisible();
  await page.getByRole("option", { name: "Voyager", exact: true }).click();
  await expect(zawadi.getByRole("combobox", { name: "Numbers band" })).toHaveText(/Voyager/);
  // The Voyager band starts Numbers at level 3; Animals is unchanged.
  const summary = page.locator("p", { hasText: /Numbers: Now:/ }).first();
  await expect(summary).toContainText("Numbers: Now: Level 3");
  await expect(summary).toContainText("Animals: Now: Level 2");
  await noSideScroll(page);
  await shot(page, testInfo, "adp06-bands");

  // In a Numbers lesson she now gets 4 choices.
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/lesson/counting-1-5/3");
  await page.getByRole("button", { name: "Let's play!" }).click();
  await expect(page.locator("[data-answer]").first()).toBeVisible();
  await expect(page.locator("[data-answer]")).toHaveCount(4);

  // Choosing her age band again puts Numbers back.
  await page.goto("/family/settings");
  await passGate(page);
  await zawadi.getByRole("combobox", { name: "Numbers band" }).click();
  await page.getByRole("option", { name: "Sprout (age)" }).click();
  await expect(page.locator("p", { hasText: /Numbers: Now:/ }).first()).toContainText("Numbers: Now: Level 2");
});
