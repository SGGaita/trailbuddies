import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot } from "./helpers.js";

// BUD-10: the same buddy grows up: a coach tone and calmer movement from 8, and a quiet buddy
// for teens and adults that only appears when asked.

async function as(page, name) {
  await page.goto("/play");
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await expect(page).toHaveURL(/\/play\/(map|buddies)$/);
}

/** Open a lesson and get to its first question. */
async function lesson(page) {
  await page.goto("/play/lesson/counting-1-5/2");
  const go = page.getByRole("button", { name: /Let's (go|play)!/ });
  const answer = page.locator('[data-answer="yes"]').first();
  await expect(go.or(answer).first()).toBeVisible();
  if (await go.isVisible()) await go.click();
  return answer;
}

test("older learners get the coach tone and can make their buddy quiet; young ones don't", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));

  // Zawadi (6): the playful buddy, and no quiet switch.
  await as(page, "Zawadi");
  await page.goto("/play/buddies");
  await expect(page.getByRole("heading", { name: "Choose your buddy" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Quiet buddy" })).toHaveCount(0);
  await lesson(page);
  await expect(page.locator('svg[data-style="playful"]:visible').first()).toBeVisible();
  await expect(page.locator("[data-ask-buddy]")).toHaveCount(0);

  // Joseph (an adult): the same Kiki, calmer, greeting him in the coach's words.
  await as(page, "Joseph");
  await page.goto("/play/map");
  const greeting = /^(Last time: .+\. Up next: .+\.|You finished .+\. .+ is next if you're up for it\.|Welcome back\.|Back again, nice\.|Welcome back\. Ready when you are\.|Good to see you again\. Let's pick up where we left off\.)$/;
  await expect(page.getByText(greeting).first()).toBeVisible();
  await expect(page.locator('svg[aria-label="Kiki the turtle"]:visible').first()).toHaveAttribute("data-style", "coach");
  await shot(page, testInfo, "bud10-coach-map");

  // He makes Kiki quiet: in lessons Kiki waits to be asked; questions are still there.
  await page.goto("/play/buddies");
  const quiet = page.getByRole("switch", { name: "Quiet buddy" });
  await page.getByText("Quiet buddy", { exact: true }).click();
  await expect(quiet).toBeChecked();
  await noSideScroll(page);
  await shot(page, testInfo, "bud10-quiet-switch");
  await lesson(page);
  const ask = page.getByRole("button", { name: "Ask Kiki" });
  await expect(ask).toBeVisible();
  await expect(page.getByRole("img", { name: "Kiki the turtle" })).toHaveCount(0);
  await expect(page.getByRole("status")).not.toBeEmpty();
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "bud10-quiet-lesson");
  await ask.click();
  await expect(page.locator('svg[aria-label="Kiki the turtle"]:visible').first()).toBeVisible();
  await expect(ask).toHaveCount(0);
});
