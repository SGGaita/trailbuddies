import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot } from "./helpers.js";

// GAM-08: each subject's signature game opens once its unit is finished.
test.describe.configure({ timeout: 150_000 });

/** Record lessons as played for a learner, as finishing them would (demo family's event log). */
async function played(page, learnerId, lessonIds) {
  await page.evaluate(
    ([id, ids]) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("trailbuddies-demo");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("events", "readwrite");
          ids.forEach((lessonId, i) =>
            tx.objectStore("events").put({
              id: `zz-e2e-${lessonId}-${i}`,
              type: "lesson_completed",
              learnerId: id,
              at: new Date(Date.now() - 3 * 86_400_000).toISOString(), // days ago, so today's play time is untouched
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

async function openCorner(page) {
  await page.goto("/play/more/games");
  await expect(page.locator("[data-subject-games]")).toBeVisible();
}

test("subject games unlock with their unit; colour mixer and feed the animal play to the end", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  const zawadi = await page.evaluate(() => JSON.parse(localStorage.getItem("trailbuddies-family-v3")).state.activeId);

  // Locked until the unit is finished: tapping says which unit opens it.
  await openCorner(page);
  const mixer = page.locator('[data-subject-game="mixer"]');
  await expect(mixer).toHaveText(/Finish Mixing colours to unlock/);
  await page.goto("/play/game/mixer/mixing-colours");
  await expect(page).toHaveURL(/\/play\/more\/games$/); // a direct link goes back too

  // Finish Mixing colours and Where animals live.
  await played(page, zawadi, ["mixing-colours-1", "mixing-colours-2", "mixing-colours-3", "mixing-colours-4"]);
  await played(page, zawadi, ["where-animals-live-1", "where-animals-live-2", "where-animals-live-3", "where-animals-live-4"]);
  await page.reload();
  await openCorner(page);
  await expect(mixer).toHaveAttribute("href", "/play/game/mixer/mixing-colours");
  await expect(page.locator('[data-subject-game="feed"]')).toHaveAttribute("href", "/play/game/feed/where-animals-live");
  await page.locator("[data-subject-games]").scrollIntoViewIfNeeded();
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "gam08-corner");

  // Colour mixer: a wrong mix says what it made; the right pots make the colour.
  await mixer.click();
  const board = page.locator("[data-mixer]");
  await expect(board).toBeVisible();
  const status = page.getByRole("status").filter({ hasText: /^Question/ });
  const total = Number((await status.innerText()).match(/of (\d+)/)[1]);
  const [a, b] = (await board.getAttribute("data-recipe")).split(",");
  const pots = await page.locator("[data-pot]").evaluateAll((els) => els.map((e) => e.getAttribute("data-pot")));
  const odd = pots.find((p) => p !== a && p !== b);
  await page.locator(`[data-pot="${a}"]`).click();
  await page.locator(`[data-pot="${odd}"]`).click();
  await expect(page.locator("[data-mixer-note]")).toHaveText(/ make .+\. Let's try again for /);
  await shot(page, testInfo, "gam08-mixer-wrong");
  for (let k = 1; k <= total; k++) {
    await expect(status).toHaveText(`Question ${k} of ${total}`, { timeout: 8000 });
    await expect(page.locator("[data-pot]").first()).toBeEnabled({ timeout: 6000 });
    const [x, y] = (await board.getAttribute("data-recipe")).split(",");
    await page.locator(`[data-pot="${x}"]`).click();
    await page.locator(`[data-pot="${y}"]`).click();
    await expect(page.locator("[data-mixer-note]")).toHaveText(/^Yes! /);
  }
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 10_000 });

  // Feed the animal: a wrong food is refused; the right one is eaten.
  await openCorner(page);
  await page.locator('[data-subject-game="feed"]').click();
  const feed = page.locator("[data-feed]");
  await expect(feed).toBeVisible();
  await expect(page.locator("[data-feed-ask]")).toHaveText(/^What does the .+ eat\?$/);
  await shot(page, testInfo, "gam08-feed");
  const fstatus = page.getByRole("status").filter({ hasText: /^Question/ });
  const ftotal = Number((await fstatus.innerText()).match(/of (\d+)/)[1]);
  const right = await feed.getAttribute("data-food");
  await page.locator(`[data-food-choice]:not([data-food-choice="${right}"])`).first().click();
  await expect(page.locator("[data-feed-note]")).toHaveText(/^No thank you!/);
  for (let k = 1; k <= ftotal; k++) {
    await expect(fstatus).toHaveText(`Question ${k} of ${ftotal}`, { timeout: 8000 });
    await page.locator(`[data-food-choice="${await feed.getAttribute("data-food")}"]`).click();
    await expect(page.locator("[data-feed-note]")).toHaveText(/^Yum! /);
  }
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 10_000 });
});

/** Tap the tray in the order the board expects (one wrong tap first). */
async function playOrder(page) {
  const board = page.locator("[data-order-board]");
  await expect(board).toBeVisible();
  const order = JSON.parse(await board.getAttribute("data-order"));
  await page.locator(`[data-tray="${order[order.length - 1]}"]`).click();
  await expect(page.locator("[data-order-note]")).toHaveText(/^Not yet!/);
  for (const [i, id] of order.entries()) {
    await page.locator(`[data-tray="${id}"]`).click();
    await expect(page.locator(`[data-slot="${i}"]`)).toHaveAttribute("data-filled", id);
  }
}

test("planet line-up and timeline ladder: put things in order", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Joseph/ }).click(); // an older learner: all 8 planets, times on the ladder
  const joseph = await page.evaluate(() => JSON.parse(localStorage.getItem("trailbuddies-family-v3")).state.activeId);
  await openCorner(page);
  await expect(page.locator('[data-subject-game="planets"]')).toHaveText(/Finish My first space mission to unlock/);
  await played(page, joseph, ["my-first-space-mission-1", "my-first-space-mission-2", "my-first-space-mission-3"]);
  await played(page, joseph, ["clocks-and-my-day-1", "clocks-and-my-day-2", "clocks-and-my-day-3", "clocks-and-my-day-4"]);
  await page.reload();
  await openCorner(page);

  await page.locator('[data-subject-game="planets"]').click();
  await expect(page.locator("[data-order-ask]")).toHaveText("Which planet comes next from the Sun?");
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "gam08-planets");
  await playOrder(page);
  await expect(page.locator("[data-order-note]")).toHaveText(/./);
  await shot(page, testInfo, "gam08-planets-done");
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 10_000 });

  await openCorner(page);
  await page.locator('[data-subject-game="ladder"]').click();
  await expect(page.locator("[data-ladder]")).toBeVisible();
  await shot(page, testInfo, "gam08-ladder");
  await playOrder(page);
  await shot(page, testInfo, "gam08-ladder-done");
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 10_000 });
});

test("what to wear and tangram: dress for the weather, build pictures from shapes", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  const zawadi = await page.evaluate(() => JSON.parse(localStorage.getItem("trailbuddies-family-v3")).state.activeId);
  await openCorner(page);
  await expect(page.locator('[data-subject-game="wear"]')).toHaveText(/Finish Watch the weather to unlock/);
  await expect(page.locator('[data-subject-game="tangram"]')).toHaveText(/Finish More shapes to unlock/);
  await played(page, zawadi, ["watch-the-weather-1", "watch-the-weather-2", "watch-the-weather-3"]);
  await played(page, zawadi, ["more-shapes-1", "more-shapes-2", "more-shapes-3", "more-shapes-4"]);
  await page.reload();
  await openCorner(page);
  await page.locator("[data-subject-games]").scrollIntoViewIfNeeded();
  await shot(page, testInfo, "gam08-corner-all");

  // What to wear: something that doesn't suit the day is refused; the ones that do go on.
  await page.locator('[data-subject-game="wear"]').click();
  const wear = page.locator("[data-wear]");
  await expect(wear).toBeVisible();
  const wstatus = page.getByRole("status").filter({ hasText: /^Question/ });
  const wtotal = Number((await wstatus.innerText()).match(/of (\d+)/)[1]);
  for (let k = 1; k <= wtotal; k++) {
    await expect(wstatus).toHaveText(`Question ${k} of ${wtotal}`, { timeout: 8000 });
    await expect(page.locator("[data-cloth]").first()).toBeEnabled({ timeout: 6000 });
    const fits = JSON.parse(await wear.getAttribute("data-fits"));
    if (k === 1) {
      const all = await page.locator("[data-cloth]").evaluateAll((els) => els.map((e) => e.getAttribute("data-cloth")));
      await page.locator(`[data-cloth="${all.find((c) => !fits.includes(c))}"]`).click();
      await expect(page.locator("[data-wear-note]")).toHaveText(/isn't right for/);
      await shot(page, testInfo, "gam08-wear");
    }
    const need = Number((await page.locator("[data-wear-ask]").innerText()).match(/Put on (\d+)/)[1]);
    for (const c of fits.slice(0, need)) await page.locator(`[data-cloth="${c}"]`).click();
    await expect(page.locator("[data-wear-note]")).toHaveText(/^All ready for/);
  }
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 10_000 });

  // Tangram: a shape the picture doesn't need gets "look again"; the right ones build it.
  await openCorner(page);
  await page.locator('[data-subject-game="tangram"]').click();
  const tg = page.locator("[data-tangram]");
  await expect(tg).toBeVisible();
  const tstatus = page.getByRole("status").filter({ hasText: /^Question/ });
  const ttotal = Number((await tstatus.innerText()).match(/of (\d+)/)[1]);
  for (let k = 1; k <= ttotal; k++) {
    await expect(tstatus).toHaveText(`Question ${k} of ${ttotal}`, { timeout: 8000 });
    await expect(page.locator("[data-shape]").first()).toBeEnabled({ timeout: 6000 });
    const needs = JSON.parse(await tg.getAttribute("data-needs"));
    if (k === 1) {
      const tray = await page.locator("[data-shape]").evaluateAll((els) => els.map((e) => e.getAttribute("data-shape")));
      await page.locator(`[data-shape="${tray.find((s) => !needs.includes(s))}"]`).click();
      await expect(page.locator("[data-tangram-note]")).toHaveText(/^There's no .+ Look again!$/);
    }
    for (const [i, shape] of needs.entries()) {
      await page.locator(`[data-shape="${shape}"]`).click();
      if (i === 0 && k === 1) await shot(page, testInfo, "gam08-tangram");
    }
    await expect(page.locator("[data-tangram-note]")).toHaveText(/^You made /);
  }
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 10_000 });
});
