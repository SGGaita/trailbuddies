import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, settled, shot } from "./helpers.js";

// BLD-11: a grown-up chains lessons into a trail with a checkpoint; the child walks it in order.
test.describe.configure({ timeout: 120_000 });

const KEY = "trailbuddies-family-v3";

/** Two more family lessons for the demo family (copies of "Around our house"). */
async function moreLessons(page) {
  await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key));
    const house = saved.state.lessons.find((l) => l.id === "demo-house");
    saved.state.lessons.push(
      { ...house, id: "demo-beach", title: "At the beach" },
      { ...house, id: "demo-boat", title: "On the boat" },
    );
    localStorage.setItem(key, JSON.stringify(saved));
  }, KEY);
  await page.reload();
}

/** Record events for a learner in the demo family's log, as playing would. */
async function record(page, events) {
  await page.evaluate(
    (list) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("trailbuddies-demo");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction("events", "readwrite");
          list.forEach((e) => tx.objectStore("events").put({ ...e, at: new Date(Date.now() - 3 * 86_400_000).toISOString(), sent: 1 }));
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        };
      }),
    events,
  );
}
const finished = (learnerId, id) => ({
  id: `zz-e2e-${id}`,
  type: "lesson_completed",
  learnerId,
  data: { lessonId: `custom-${id}`, unitId: `custom-${id}`, subjectId: "family", kind: "custom", stars: 2, durationSec: 90 },
});

test("a grown-up makes a trail; the child walks it in order to the checkpoint and the trophy", async ({ page }, testInfo) => {
  await demo(page);
  await moreLessons(page);

  // P13: name it, tap three lessons in order, keep the jigsaw checkpoint, for Zawadi.
  await page.goto("/family/create");
  await passGate(page);
  await page.getByRole("link", { name: "Make a trail" }).click();
  await expect(page.getByRole("heading", { name: "Make a trail" })).toBeVisible();
  const save = page.getByRole("button", { name: "Save trail" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Trail name").fill("Our trip to the coast");
  for (const title of ["At the beach", "On the boat", "Around our house"])
    await page.locator(`[data-trail-lesson="${title}"]`).click();
  await expect(page.locator('[data-trail-lesson="On the boat"]')).toContainText("2");
  const who = page.getByRole("group", { name: "Who is it for?" });
  for (const chip of await who.getByRole("button").all())
    if ((await chip.getAttribute("aria-pressed")) === "true" && !/Zawadi/.test(await chip.innerText())) await chip.click();
  await expect(page.getByRole("button", { name: "Jigsaw" })).toHaveAttribute("aria-pressed", "true");
  await noSideScroll(page);
  await shot(page, testInfo, "bld11-builder");
  await save.click();
  await expect(page).toHaveURL(/\/family\/create$/);
  await expect(page.locator('[data-trail="Our trip to the coast"]')).toContainText("3 lessons · Jigsaw");

  // C22: Zawadi sees a winding trail; only the first stone is open.
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  const zawadi = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).state.activeId, KEY);
  await page.goto("/play/more/island");
  const trail = page.locator('[data-custom-trail="Our trip to the coast"]');
  await expect(trail).toBeVisible();
  const states = () => trail.locator("[data-stop]").evaluateAll((els) => els.map((e) => `${e.dataset.stop}:${e.dataset.state}`));
  await expect.poll(states).toEqual(["lesson:next", "lesson:locked", "lesson:locked", "checkpoint:locked", "trophy:locked"]);
  await expect(trail.getByRole("link", { name: "Lesson 1: At the beach" })).toHaveAttribute("href", "/play/custom?id=demo-beach");
  // The trail's lessons aren't loose on the island as well.
  await expect(page.getByRole("region", { name: "From my family" }).locator('a[href^="/play/custom"]')).toHaveCount(1);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "bld11-island");

  // A locked lesson can't be opened by its link either.
  await page.goto("/play/custom?id=demo-boat");
  await expect(page).toHaveURL(/\/play\/more\/island$/);

  // After the beach, the boat is next.
  await record(page, [finished(zawadi, "demo-beach")]);
  await page.reload();
  await expect.poll(states).toEqual(["lesson:done", "lesson:next", "lesson:locked", "checkpoint:locked", "trophy:locked"]);

  // All three lessons: the checkpoint jigsaw opens with the trail's pictures.
  await record(page, [finished(zawadi, "demo-boat"), finished(zawadi, "demo-house")]);
  await page.reload();
  await expect.poll(states).toEqual(["lesson:done", "lesson:done", "lesson:done", "checkpoint:next", "trophy:locked"]);
  await trail.getByRole("link", { name: "Checkpoint: Jigsaw" }).click();
  await expect(page).toHaveURL(/\/play\/game\/jigsaw\/trail\?trail=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Jigsaw · Our trip to the coast");
  await expect(page.getByRole("link", { name: "Back to Family Island" })).toBeVisible();

  // Playing the checkpoint wins the trophy.
  const trailId = new URL(page.url()).searchParams.get("trail");
  await record(page, [
    { id: "zz-e2e-cp", type: "game_finished", learnerId: zawadi, data: { game: "jigsaw", unitId: `trail-${trailId}` } },
  ]);
  await page.goto("/play/more/island");
  await expect(trail).toHaveAttribute("data-finished", "yes");
  await expect(trail.getByRole("img", { name: "Trophy won!" })).toBeVisible();
  await shot(page, testInfo, "bld11-trophy");
});
