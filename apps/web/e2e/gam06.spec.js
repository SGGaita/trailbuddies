import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot } from "./helpers.js";

// GAM-06: items fall; sort each into its basket. Speed rises gently; mistakes never end the race.
test.describe.configure({ timeout: 150_000 });

const lane = (page) => page.locator("[data-race-item]").locator("..");
const duration = async (page) => parseFloat(await lane(page).evaluate((el) => getComputedStyle(el).animationDuration));

test("sorting race: drag or tap into baskets; a wrong basket or a landing only slows it; the race ends when all are sorted", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);

  // Play Where animals live lesson 1 so the topic opens in the games corner.
  await page.goto("/play/lesson/where-animals-live/1");
  const done = page.getByRole("heading", { level: 1, name: /Lesson done!/ });
  // Clicks give up after 3 s: a step can move on mid-click (then the loop just looks again).
  for (let i = 0; i < 40 && !(await done.isVisible()); i++) {
    const go = page.getByRole("button", { name: "Let's play!" });
    const yes = page.locator('[data-answer="yes"]');
    if (await go.isVisible()) await go.click({ timeout: 3000 }).catch(() => {});
    else if (await yes.first().isVisible()) await yes.first().click({ timeout: 3000 }).catch(() => {});
    else if (await page.locator('[data-side="l"]').first().isVisible())
      for (const id of await page.locator('[data-side="l"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-pair")))) {
        await page.locator(`[data-side="l"][data-pair="${id}"]`).click({ timeout: 3000 }).catch(() => {});
        await page.locator(`[data-side="r"][data-pair="${id}"]`).click({ timeout: 3000 }).catch(() => {});
      }
    await page
      .getByRole("button", { name: /Next/ })
      .click({ timeout: 1500 })
      .catch(() => {});
  }
  await expect(done).toBeVisible();
  await settled(page);

  // Games corner: the race lists only topics that sort.
  await page.goto("/play/more/games");
  await page.getByRole("radio", { name: /Sorting race/ }).click();
  await expect(page.getByRole("link", { name: "Where animals live" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Counting 1 to 5" })).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, testInfo, "gam06-corner");
  await page.getByRole("link", { name: "Where animals live" }).click();
  await expect(page).toHaveURL(/\/play\/game\/race\/where-animals-live$/);

  const item = page.locator("[data-race-item]");
  const status = page.getByRole("status").filter({ hasText: /^Sorted:/ });
  await expect(item).toBeVisible();
  await expect(status).toHaveText(/^Sorted: 0 of (8|12|16)$/);
  const total = Number((await status.innerText()).match(/of (\d+)/)[1]);
  const start = await duration(page);
  await shot(page, testInfo, "gam06-race");

  // A wrong basket: nothing sorted, the item goes back up.
  const bin = await item.getAttribute("data-bin");
  const wrong = page.locator(`[data-basket]:not([data-basket="${bin}"])`).first();
  await wrong.click();
  await expect(status).toHaveText(new RegExp(`^Sorted: 0 of ${total}$`));
  await expect(item).toBeVisible();

  // Drag one into its basket, once it has fallen into view.
  const sky = await page.locator("[data-race-sky]").boundingBox();
  await expect.poll(async () => (await item.boundingBox()).y, { timeout: 10_000 }).toBeGreaterThan(sky.y + 4);
  const from = await item.boundingBox();
  const to = await page.locator(`[data-basket="${await item.getAttribute("data-bin")}"]`).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(status).toHaveText(new RegExp(`^Sorted: 1 of ${total}$`));

  // Two more by tapping: the fall gets a little quicker.
  for (let k = 0; k < 2; k++) await page.locator(`[data-basket="${await item.getAttribute("data-bin")}"]`).click();
  await expect(status).toHaveText(new RegExp(`^Sorted: 3 of ${total}$`));
  expect(await duration(page)).toBeLessThan(start);

  // Let one land: it floats back up and its basket glows; the race goes on.
  const landing = await item.getAttribute("data-bin");
  await expect(page.locator(`[data-basket="${landing}"]`)).toHaveClass(/glow/, { timeout: 15_000 });
  await expect(status).toHaveText(new RegExp(`^Sorted: 3 of ${total}$`));
  await shot(page, testInfo, "gam06-landed");

  // The rest with the number keys.
  const bins = await page.locator("[data-basket]").evaluateAll((els) => els.map((e) => e.getAttribute("data-basket")));
  for (let k = 3; k < total; k++) {
    await page.keyboard.press(String(bins.indexOf(await item.getAttribute("data-bin")) + 1));
    await expect(status).toHaveText(new RegExp(`^Sorted: ${k + 1} of ${total}$`));
  }
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible();
  await shot(page, testInfo, "gam06-done");
});
