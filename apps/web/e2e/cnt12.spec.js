import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";

// CNT-12: word families, more than one, joining words.
test.describe.configure({ timeout: 150_000 });

/** Fill the empty slots of a build-word step from the tray, in order. */
async function buildIt(page) {
  const word = await page.locator("[data-word]").getAttribute("data-word");
  const slots = page.getByRole("button", { name: /^(Letter|Word) \d+: / });
  const labels = await slots.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const join = labels[0].startsWith("Word");
  const parts = join ? null : [...word];
  for (let i = 0; i < labels.length; i++) {
    if (!labels[i].endsWith("empty")) continue;
    if (join) {
      // Joining: the tiles are words; put them in the order that spells the word.
      const tiles = await page.locator("[data-letter]").evaluateAll((els) => els.map((e) => e.getAttribute("data-letter")));
      const first = tiles.find((t) => word.startsWith(t) && tiles.some((u) => t + u === word));
      const second = word.slice(first.length);
      await page.locator(`[data-letter="${first}"]`).first().click();
      await page.locator(`[data-letter="${second}"]`).first().click();
      return word;
    }
    await page.locator(`[data-letter="${parts[i]}"]`).first().click();
  }
  return word;
}

async function playTo(page, unit, step) {
  await page.goto(`/play/go?unit=${unit}&step=${step}&preview=1&learner=zawadi`);
  await page.getByRole("button", { name: /Let's play/ }).click();
  await expect(page.locator("[data-word]")).toBeVisible();
}

test("change c to h; add s for three dogs; join sun and flower", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");

  await playTo(page, "word-building", 1);
  await expect(page.getByText(/Change the \w to \w/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Letter [23]: a|Letter 3: t/ }).first()).toBeVisible(); // given letters in place
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "cnt12-family");
  await buildIt(page);
  await expect(page.getByText(/cat, hat, bat, rat/).first()).toBeVisible();

  await playTo(page, "word-building", 3);
  await expect(page.getByText(/^One (dog|hen|cup)\. Three …\?$/).first()).toBeVisible();
  await settled(page);
  await shot(page, testInfo, "cnt12-plural");
  await buildIt(page);
  await expect(page.getByText(/One (dog|hen|cup), (three|lots of) (dogs|hens|cups)/).first()).toBeVisible();

  await playTo(page, "word-building", 4);
  await expect(page.getByText(/^Join \w+ and \w+\.$/).first()).toBeVisible();
  await settled(page);
  await shot(page, testInfo, "cnt12-join");
  const made = await buildIt(page);
  await expect(page.locator('[data-joined="yes"]')).toBeVisible();
  await expect(page.getByText(new RegExp(`make ${made}|${made}! You joined`, "i")).first()).toBeVisible();
  expect(page.errors).toEqual([]);
});
