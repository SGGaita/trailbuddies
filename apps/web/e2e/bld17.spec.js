import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, settled, shot, traceStep, watchErrors } from "./helpers.js";

// BLD-17: grown-ups make their own tracing: draw it, a shapes library, a name.
test.describe.configure({ timeout: 180_000 });
const DONE = /Lesson done|Well done/;

async function card(page, name, query, trace) {
  await page.getByRole("button", { name: "Add a card" }).click();
  await page.getByRole("button", { name: "Picture", exact: true }).click();
  await page.getByLabel("Search pictures").fill(query);
  await page.getByRole("button", { name: query, exact: true }).first().click();
  await page.getByLabel("Name on the card").fill(name);
  const maker = page.getByTestId("trace-maker");
  await maker.scrollIntoViewIfNeeded();
  await trace(maker);
  await page.getByRole("button", { name: "Save card" }).click();
}

test("draw a kite, pick a heart, type a name; the child traces all three", async ({ page }, testInfo) => {
  watchErrors(page);
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/family/create");
  await passGate(page);
  await page.getByRole("link", { name: "Make a lesson" }).click();
  await page.getByLabel("Lesson name").fill("Things to trace");

  // A library shape.
  await card(page, "heart", "heart", async (m) => {
    await m.getByRole("button", { name: "Pick a shape" }).click();
    await m.getByRole("button", { name: "Heart" }).click();
    await expect(m.getByTestId("trace-preview")).toBeVisible();
  });

  // A drawing: a kite outline and its tail, then a slip that's too small on its own.
  await card(page, "kite", "kite", async (m) => {
    await m.getByRole("button", { name: "Draw it" }).click();
    const padEl = m.getByTestId("trace-pad");
    await expect(m.getByRole("button", { name: "Use this drawing" })).toBeDisabled();
    await padEl.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const b = await padEl.boundingBox();
    const P = (x, y) => [b.x + (b.width * x) / 100, b.y + (b.height * y) / 100];
    const stroke = async (pts) => {
      await page.mouse.move(...P(...pts[0]));
      await page.mouse.down();
      for (const p of pts.slice(1)) await page.mouse.move(...P(...p), { steps: 5 });
      await page.mouse.up();
    };
    await stroke([[50, 15], [72, 42], [50, 70], [28, 42], [50, 15]]);
    await stroke([[50, 70], [56, 78], [50, 84]]);
    await expect(padEl).toHaveAttribute("aria-label", "Drawing pad, 2 lines so far");
    await m.getByRole("button", { name: "Undo" }).click();
    await expect(padEl).toHaveAttribute("aria-label", "Drawing pad, 1 lines so far");
    await stroke([[50, 70], [56, 78], [50, 84]]);
    await m.getByRole("button", { name: "Use this drawing" }).click();
    await expect(m.getByTestId("trace-preview")).toBeVisible();
    await settled(page);
    await noSideScroll(page);
    await shot(page, testInfo, "bld17-draw");
  });

  // A name, traced from the app's letters.
  await card(page, "Amani", "girl", async (m) => {
    await m.getByRole("button", { name: "A name or word" }).click();
    await m.getByLabel("Name or word to trace").fill("Amani!");
    await expect(m.getByLabel("Name or word to trace")).toHaveValue("Amani");
    await expect(m.getByTestId("trace-preview")).toBeVisible();
  });

  await page.getByRole("button", { name: "Next: choose a game" }).click();
  await page.getByRole("radio", { name: /Learn the names/ }).click();
  await page.getByRole("button", { name: "Preview as a child" }).click();
  await expect(page.getByText("Preview: nothing is saved")).toBeVisible();
  await page.getByRole("button", { name: /Let's play/ }).click();

  const traced = new Set();
  for (let i = 0; i < 60; i++) {
    if (await page.getByRole("heading", { level: 1, name: DONE }).isVisible()) break;
    const trace = page.locator("[data-trace]");
    if (await trace.isVisible()) {
      traced.add((await trace.getAttribute("aria-label")).replace(/: stroke.*/, ""));
      if (traced.size === 1) {
        await settled(page);
        await shot(page, testInfo, "bld17-play");
      }
      await traceStep(page);
    } else {
      const yes = page.locator('[data-answer="yes"]').first();
      if (await yes.isVisible()) await yes.click();
      const left = page.locator('[data-side="l"]');
      if ((await left.count()) && (await left.first().isVisible()))
        for (const id of await left.evaluateAll((els) => els.map((e) => e.getAttribute("data-pair")))) {
          await page.locator(`[data-side="l"][data-pair="${id}"]`).click();
          await page.locator(`[data-side="r"][data-pair="${id}"]`).click();
        }
    }
    await page.getByRole("button", { name: /Next/ }).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(250);
  }
  await expect(page.getByRole("heading", { level: 1, name: DONE })).toBeVisible();
  expect([...traced].sort()).toEqual(["Trace Amani", "Trace heart", "Trace kite"]);
  expect(page.errors).toEqual([]);
});
