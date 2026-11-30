import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, traceStep } from "./helpers.js";

// ADP-07: a finished unit's banner offers a Legendary replay at the next band, for bonus treasures.
test.describe.configure({ timeout: 120_000 });

const UNIT = "counting-1-5";
const LESSONS = [1, 2, 3, 4, 5, 6].map((n) => `${UNIT}-${n}`);

/** Record the unit's lessons and trophy as finished (the demo family's event log). */
async function finishUnit(page, learnerId) {
  await page.evaluate(
    ([id, unitId, ids]) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("trailbuddies-demo");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction("events", "readwrite");
          [...ids, `${unitId}-trophy`].forEach((lessonId, i) =>
            tx.objectStore("events").put({
              id: `zz-e2e-${lessonId}-${i}`,
              type: "lesson_completed",
              learnerId: id,
              at: new Date(Date.now() - 3 * 86_400_000).toISOString(), // days ago: today's play time is untouched
              data: { lessonId, unitId, kind: lessonId.endsWith("trophy") ? "trophy" : "lesson", stars: 2, durationSec: 120 },
              sent: 1,
            }),
          );
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        };
      }),
    [learnerId, UNIT, LESSONS],
  );
}

test("Legendary: a finished unit replays harder and pays a bonus", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  // Not finished yet: no Legendary on the banner.
  await page.goto("/play/trail/numbers");
  await expect(page.locator(`[data-banner="${UNIT}"]`)).toBeVisible();
  await expect(page.locator(`[data-legendary="${UNIT}"]`)).toHaveCount(0);

  await finishUnit(page, "zawadi");
  await page.reload();
  const legendary = page.locator(`[data-legendary="${UNIT}"]`);
  await expect(legendary).toBeVisible();
  await expect(legendary).toHaveAccessibleName(/Legendary: harder questions, bonus treasures/);
  await legendary.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "adp07-banner");

  // The replay: 8 questions at level 3 (up to 4 choices), all answered right.
  await legendary.click();
  await expect(page).toHaveURL(new RegExp(`/play/lesson/${UNIT}/legendary$`));
  await expect(page.getByText(/1 of 8/)).toBeVisible();
  const wider = [];
  for (let i = 0; i < 8; i++) {
    await expect(page.getByText(new RegExp(`^${i + 1} of 8$`))).toBeVisible();
    const tile = page.locator('[data-answer="yes"]');
    const left = page.locator('[data-side="l"]');
    const order = page.locator("[data-order]");
    await tile.or(left.first()).or(order.first()).or(page.locator("[data-trace]")).first().waitFor();
    if (await traceStep(page)) {
      /* traced */
    } else if (await tile.isVisible()) {
      // Some questions are always two-way (more or fewer); every wider one shows level 3's four.
      wider.push(await page.locator("[data-answer]").count());
      await tile.click();
    } else if (await left.first().isVisible()) {
      for (const id of await left.evaluateAll((els) => els.map((e) => e.getAttribute("data-pair")))) {
        await page.locator(`[data-side="l"][data-pair="${id}"]`).click();
        await page.locator(`[data-side="r"][data-pair="${id}"]`).click();
      }
    } else {
      const n = await order.count();
      for (let k = 0; k < n; k++) await page.locator(`[data-order="${k}"]`).click();
    }
    await page
      .getByRole("button", { name: /^(Next|Finish)/ })
      .first()
      .click({ timeout: 3000 })
      .catch(() => {});
  }
  await expect(page.getByRole("heading", { level: 1, name: "Legendary!" })).toBeVisible();
  expect(wider.filter((n) => n > 2).every((n) => n === 4)).toBe(true);
  // 25 for the legendary round (a trophy pays 15), plus the usual perfect and daily-goal extras.
  const earned = page.locator('[aria-label$=" treasures"]').first();
  await expect(earned).toBeVisible();
  const n = Number((await earned.getAttribute("aria-label")).replace(/\D/g, ""));
  expect(n).toBeGreaterThanOrEqual(25);
  await settled(page);
  await shot(page, testInfo, "adp07-done");

  // The banner keeps the best stars; the unit's own trophy is unchanged.
  await page.goto("/play/trail/numbers");
  await expect(legendary).toHaveText(/★/);
  await expect(legendary).toHaveAccessibleName(/Your best: \d stars/);
});
