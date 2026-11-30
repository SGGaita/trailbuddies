import { expect, test } from "@playwright/test";
import { demo, dismissBadges, noSideScroll, settled, shot } from "./helpers.js";

// GAM-09: a 10-question quiz show from finished units, with a score and a personal best.
test.describe.configure({ timeout: 180_000 });

/** Record lessons as played (days ago, so today's play time is untouched). */
async function played(page, learnerId, lessonIds) {
  await page.evaluate(
    ([id, ids]) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("trailbuddies-demo");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction("events", "readwrite");
          ids.forEach((lessonId, i) =>
            tx.objectStore("events").put({
              id: `zz-e2e-${lessonId}-${i}`,
              type: "lesson_completed",
              learnerId: id,
              at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
              data: { lessonId, unitId: lessonId.replace(/-\d+$/, ""), kind: "lesson", stars: 2, durationSec: 120 },
              sent: 1,
            }),
          );
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        };
      }),
    [learnerId, lessonIds],
  );
}

/** Answer all 10: wrong on question `miss` (1-based), right otherwise. */
async function playQuiz(page, miss) {
  const status = page.getByRole("status").filter({ hasText: /^Question/ });
  for (let k = 1; k <= 10; k++) {
    await expect(status).toHaveText(`Question ${k} of 10`, { timeout: 10_000 });
    const pick = page.locator(`[data-answer="${k === miss ? "no" : "yes"}"]`).first();
    await expect(pick).toBeVisible({ timeout: 6000 });
    await pick.click();
    await expect(page.locator("[data-quiz-note]")).toHaveText(k === miss ? /^Not this time\. It was / : "Right! One point!");
    if (k === miss) await expect(page.locator('[data-answer="yes"]').first()).toBeVisible(); // the right one shows
  }
  await expect(page.locator("[data-quiz-result]")).toBeVisible({ timeout: 10_000 });
}

test("quiz show: opens after 3 finished units; 10 mixed questions; a score and a personal best", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Joseph/ }).click(); // Joseph has finished Counting 1 to 5
  const joseph = await page.evaluate(() => JSON.parse(localStorage.getItem("trailbuddies-family-v3")).state.activeId);
  await page.goto("/play/more/games");
  const tile = page.locator("[data-quiz-tile]");
  await expect(tile).toHaveText(/Finish 3 units to unlock \(1 of 3 done\)/);
  await page.goto("/play/game/quiz/all");
  await expect(page).toHaveURL(/\/play\/more\/games$/); // locked: back to the corner

  await played(page, joseph, ["where-animals-live-1", "where-animals-live-2", "where-animals-live-3", "where-animals-live-4"]);
  await played(page, joseph, ["red-yellow-blue-1", "red-yellow-blue-2", "red-yellow-blue-3", "red-yellow-blue-4"]);
  await page.reload();
  await expect(tile).toHaveText(/Quiz show10 questions from everything you know/);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "gam09-corner");

  // First show: one wrong answer, 9 out of 10, a new personal best.
  await tile.click();
  await expect(page.locator("[data-quiz]")).toBeVisible();
  await expect(page.getByText(/^From (Counting 1 to 5|Where animals live|Red, yellow, blue)$/)).toBeVisible();
  await settled(page);
  await shot(page, testInfo, "gam09-question");
  await playQuiz(page, 3);
  await expect(page.locator("[data-quiz-result]")).toContainText("You scored 9 out of 10!");
  await expect(page.locator("[data-quiz-best]")).toHaveText(/New personal best/i);
  await shot(page, testInfo, "gam09-result");
  await dismissBadges(page);

  // Again: 8 out of 10 isn't a new best; the best stays 9 (and shows in the corner).
  await page.getByRole("button", { name: "Play again" }).click();
  const status = page.getByRole("status").filter({ hasText: /^Question/ });
  await expect(status).toHaveText("Question 1 of 10");
  for (let k = 1; k <= 10; k++) {
    await expect(status).toHaveText(`Question ${k} of 10`, { timeout: 10_000 });
    await page.locator(`[data-answer="${k <= 2 ? "no" : "yes"}"]`).first().click();
    await expect(page.locator("[data-quiz-note]")).toHaveText(/./);
  }
  await expect(page.locator("[data-quiz-result]")).toContainText("You scored 8 out of 10!", { timeout: 10_000 });
  await expect(page.locator("[data-quiz-best]")).toHaveText("Your best is 9.");
  await dismissBadges(page);
  await page.goto("/play/more/games");
  await expect(tile).toContainText("Your best: 9 of 10");
});
