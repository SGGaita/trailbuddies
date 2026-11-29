import { expect, test } from "@playwright/test";
import { demo, shot } from "./helpers.js";

// Letters shown by their key pictures (🐈 for C) ask for "the picture that starts with the letter C",
// and a name in a match can be heard before it's matched (Steve, 29 Nov 2026).
test.describe.configure({ timeout: 120_000 });

test("letter questions name the starting letter; tapping a name in a match says it", async ({ page }, testInfo) => {
  // Record what the device voice is asked to say (headless Chrome may have no voice).
  await page.addInitScript(() => {
    window.__said = [];
    speechSynthesis.cancel = () => {};
    speechSynthesis.speak = (u) => {
      window.__said.push(u.text);
      setTimeout(() => u.onend?.(), 30);
    };
  });
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await page.goto("/play/lesson/letters-a-e/2"); // C, D, E: tap, then pictures to letters

  // The lesson meets C, D and E first.
  await page.getByRole("button", { name: "Let's play!" }).click();
  await expect(page.getByText(/^Tap the picture that starts with the letter [CDE]!$/).first()).toBeVisible();
  await expect(page.getByText(/^Tap [CDE]!$/)).toHaveCount(0);
  await shot(page, testInfo, "letters-tap-picture");

  // Play on to the picture match (big-and-small letter matches come first).
  const ask = page.getByText("Match each picture to the letter it starts with.").first();
  const right = page.locator('[data-side="r"]');
  for (let i = 0; i < 30 && !(await ask.isVisible()); i++) {
    const yes = page.locator('[data-answer="yes"]');
    if (await yes.first().isVisible()) await yes.first().click();
    else if (await right.first().isVisible())
      for (const id of await page.locator('[data-side="l"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-pair")))) {
        await page.locator(`[data-side="l"][data-pair="${id}"]`).click();
        await page.locator(`[data-side="r"][data-pair="${id}"]`).click();
      }
    await page
      .getByRole("button", { name: /Next/ })
      .click({ timeout: 2500 })
      .catch(() => {});
    await page.waitForTimeout(300);
  }
  await expect(ask).toBeVisible();

  // Tapping a letter on the right says it (just the letter, not "c, like in cat").
  const name = right.first();
  const label = (await name.innerText()).trim();
  await page.evaluate(() => (window.__said = []));
  await name.click();
  await expect.poll(() => page.evaluate(() => window.__said)).toContainEqual(expect.stringMatching(/^\S+$/));
  const said = await page.evaluate(() => window.__said);
  expect(said.join(" ")).not.toMatch(/like in/);
  expect(label).toMatch(/^[A-E]$/);
  await shot(page, testInfo, "letters-match");
});
