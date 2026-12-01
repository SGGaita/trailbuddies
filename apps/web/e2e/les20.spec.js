import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, traceStep } from "./helpers.js";

// LES-20: tracing units trace their new items in order, once each, ten as a 1 then a 0.
test.describe.configure({ timeout: 150_000 });

/** Play a tracing lesson to the end; returns what was traced, in order. */
async function traceLesson(page, testInfo, unit, step, shotName) {
  await page.goto(`/play/go?unit=${unit}&step=${step}&preview=1&learner=zawadi`);
  await page.getByRole("button", { name: /Let's play/ }).click();
  const trace = page.locator("[data-trace]");
  const traced = [];
  for (let i = 0; i < 40; i++) {
    if (await page.getByRole("heading", { level: 1, name: /Lesson done|Well done/ }).isVisible()) break;
    if (await trace.isVisible()) {
      const name = (await trace.getAttribute("aria-label")).replace(/: stroke.*/, "");
      if (traced.at(-1) !== name) {
        traced.push(name);
        await settled(page);
        if (traced.length === 1) {
          await noSideScroll(page);
          await shot(page, testInfo, shotName);
        }
      }
      // Traced again if a stroke didn't take (the pad may still have been settling).
      await traceStep(page);
    }
    await page.getByRole("button", { name: /Next/ }).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(page.getByRole("heading", { level: 1, name: /Lesson done|Well done/ })).toBeVisible();
  return traced;
}

test("trace 8, 9 and 10, then diamond, pentagon and hexagon, in order", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // the pad shows its strokes
  await page.goto("/play");
  expect(await traceLesson(page, testInfo, "trace-my-numbers", 3, "les20-ten")).toEqual(["Trace 8", "Trace 9", "Trace 10"]);
  expect(await traceLesson(page, testInfo, "trace-shapes", 3, "les20-diamond")).toEqual(["Trace diamond", "Trace pentagon", "Trace hexagon"]);
});

test("capital and small letters: X, Y, Z and x, y, z", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // the pad shows its strokes
  await page.goto("/play");
  expect(await traceLesson(page, testInfo, "trace-capital-letters", 6, "les20-capitals")).toEqual(["Trace X", "Trace Y", "Trace Z"]);
  expect(await traceLesson(page, testInfo, "trace-small-letters", 6, "les20-small")).toEqual(["Trace x", "Trace y", "Trace z"]);
});
