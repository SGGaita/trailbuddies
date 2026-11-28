import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, traceStep } from "./helpers.js";

// LES-12: trace a number with a start dot and arrow; off-path strokes get a gentle retry.
test.describe.configure({ timeout: 120_000 });

test("trace a number: a stroke from the wrong place is a gentle retry, the right strokes finish it", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1")); // exercises mark their answers
  await page.goto("/play");
  await page.getByRole("button", { name: /Joseph/ }).click();
  await page.goto("/play/lesson/counting-1-5/4"); // its last step is a trace
  const trace = page.locator("[data-trace]");
  for (let i = 0; i < 12 && !(await trace.isVisible()); i++) {
    const yes = page.locator('[data-answer="yes"]');
    if (await yes.isVisible()) await yes.click();
    const next = page.getByRole("button", { name: /Next/ });
    await next.click({ timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(trace).toBeVisible();
  await expect(trace).toHaveAccessibleName(/^Trace \d: stroke 1 of \d$/);
  await expect(trace.locator("[data-start]")).toHaveCount(1);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "les12-trace");

  // A stroke from the far corner: gentle retry, nothing traced.
  const b = await trace.boundingBox();
  await page.mouse.move(b.x + b.width * 0.95, b.y + b.height * 0.95);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.6, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole("status").getByText("Start at the green dot.")).toBeVisible();
  await expect(trace).toHaveAttribute("data-stroke", "0");

  // Following the strokes from their start dots finishes the trace.
  await traceStep(page);
  await expect(page.getByRole("heading", { level: 1, name: /Lesson done!/ })).toBeVisible({ timeout: 8000 });
});
