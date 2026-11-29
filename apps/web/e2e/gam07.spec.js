import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot } from "./helpers.js";

// GAM-07: trace a path through the maze to the right answer; the buddy walks it and reacts.
test.describe.configure({ timeout: 150_000 });

/** Press on each cell of a route in turn (the first is the start). */
async function trace(page, route, { drag = false } = {}) {
  const board = page.locator("[data-maze]");
  const box = await board.boundingBox();
  const n = Number(await board.getAttribute("data-n"));
  const pad = Number(await board.getAttribute("data-pad"));
  const cell = (1 - 2 * pad) / n;
  const at = ([x, y]) => [box.x + box.width * (pad + (x + 0.5) * cell), box.y + box.height * (pad + (y + 0.5) * cell)];
  if (drag) {
    await page.mouse.move(...at(route[0]));
    await page.mouse.down();
    for (const c of route.slice(1)) await page.mouse.move(...at(c), { steps: 3 });
    await page.mouse.up();
  } else for (const c of route) await page.mouse.click(...at(c));
}

test("maze: a wrong exit gets a reaction and a retry; the right exit moves on; the game finishes", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/more/games");
  await page.getByRole("radio", { name: /Maze/ }).click();
  await page.getByRole("link", { name: "Counting 1 to 5" }).click();
  await expect(page).toHaveURL(/\/play\/game\/maze\/counting-1-5$/);

  const board = page.locator("[data-maze]");
  const status = page.getByRole("status").filter({ hasText: /^Question/ });
  await expect(board).toBeVisible();
  await expect(page.locator("[data-exit]")).toHaveCount(3);
  await expect(page.locator("[data-maze-ask]")).toHaveText(/^Find .+!$/);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "gam07-maze");
  const total = Number((await status.innerText()).match(/of (\d+)/)[1]);

  // A wrong exit: the buddy says what it is and goes back to the start.
  await trace(page, JSON.parse(await board.getAttribute("data-wrong")), { drag: true });
  await expect(page.locator("[data-maze-note]")).toHaveText(/^That's .+\. Let's look for .+!$/, { timeout: 10_000 });
  await shot(page, testInfo, "gam07-wrong");
  await expect(status).toHaveText(new RegExp(`^Question 1 of ${total}$`));

  // The right exit for every question.
  for (let k = 1; k <= total; k++) {
    await expect(status).toHaveText(new RegExp(`^Question ${k} of ${total}$`), { timeout: 10_000 });
    await expect(page.locator("[data-maze-note]")).toHaveText("Draw a path from your buddy to an answer.", { timeout: 6000 }); // back at the start
    await trace(page, JSON.parse(await board.getAttribute("data-route")));
    if (k < total) await expect(status).toHaveText(new RegExp(`^Question ${k + 1} of ${total}$`), { timeout: 12_000 });
  }
  await expect(page.getByRole("heading", { name: "Well played!" })).toBeVisible({ timeout: 12_000 });
});
