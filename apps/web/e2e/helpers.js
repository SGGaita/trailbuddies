import { expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

export const shot = async (page, testInfo, name) => {
  mkdirSync("e2e/screenshots", { recursive: true });
  await page.waitForTimeout(700); // let entrance animations finish
  await page.screenshot({ path: `e2e/screenshots/${testInfo.project.name}-${name}.png` });
};

export const noSideScroll = async (page) => {
  const [sw, cw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(sw, "page scrolls sideways").toBeLessThanOrEqual(cw + 1);
};

/** Fail on console errors and uncaught exceptions. */
export function watchErrors(page, ignore = []) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    if (!ignore.some((re) => re.test(text))) errors.push(text);
  });
  page.errors = errors;
}

/** Load the demo family from the welcome screen. */
export async function demo(page) {
  await page.goto("/start");
  await page.getByRole("button", { name: "Try the demo family" }).click();
  // Loading the demo family writes a few hundred events; a busy CI phone can take a while.
  await expect(page).toHaveURL(/\/play$/, { timeout: 15_000 });
}

/** Open a locked grown-up page. The same tab may already be unlocked. */
export async function passGate(page, pin) {
  const gate = page.getByRole("heading", { name: "Grown-ups only" });
  if (!pin) {
    // After a link click the previous page's heading can still be on screen, so "no gate yet"
    // doesn't mean "already open": give the gate a moment to appear (#268 keeps unlocks on reload).
    const shown = await gate.waitFor({ state: "visible", timeout: 2_500 }).then(
      () => true,
      () => false,
    );
    if (!shown) return;
  }
  await expect(gate).toBeVisible();
  let answer = pin;
  if (!pin) {
    const q = await page.locator("[data-gate-question]").getAttribute("data-gate-question");
    const [a, b] = q.match(/\d+/g).map(Number);
    answer = String(a * b);
  }
  await page.keyboard.type(answer);
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Grown-ups only" })).toHaveCount(0);
}

/** Any praise line, in any buddy's words (packages/content/src/buddy/*.json). */
export const PRAISE =
  /right|Correct|rilliant|Yes|got it|Great|Wise|Splendid|done|Steady|Lovely|Trumpet|step at a time/i;

/**
 * Wait until events recorded on the device are saved to IndexedDB. Call it before page.goto or
 * reload right after something was recorded (a tap that records happens in memory first).
 */
export const settled = (page) => page.waitForFunction(() => !globalThis.__tbSaving);

/**
 * LES-12: trace every stroke of a trace step, if one is showing (tb_e2e puts the strokes on
 * the canvas as data-trace). Returns true when it traced something.
 */
export async function traceStep(page) {
  const box = page.locator("[data-trace]");
  if (!(await box.isVisible().catch(() => false))) return false;
  const strokes = JSON.parse(await box.getAttribute("data-trace"));
  const b = await box.boundingBox();
  const at = ([x, y]) => [b.x + (x / 100) * b.width, b.y + (y / 100) * b.height];
  for (const s of strokes) {
    await page.mouse.move(...at(s[0]));
    await page.mouse.down();
    for (const p of s.slice(1)) await page.mouse.move(...at(p), { steps: 2 });
    await page.mouse.up();
  }
  return true;
}

/**
 * LES-13: set a clock step with its buttons, if one is showing (tb_e2e puts the answer on the
 * face as data-clock), then tap Done. Returns true when it set a clock.
 */
export async function clockStep(page) {
  const face = page.locator("[data-clock]");
  if (!(await face.isVisible().catch(() => false))) return false;
  const done = page.getByRole("button", { name: "Done", exact: true });
  if (await done.isDisabled()) return false; // already set: the step is waiting for Next
  const want = await face.getAttribute("data-clock");
  const [wh, wm] = want.split(":").map(Number);
  for (let i = 0; i < 40; i++) {
    const [h, m] = (await face.getAttribute("data-set")).split(":").map(Number);
    if (h === wh && m === wm) break;
    if (m !== wm) await page.getByRole("button", { name: "Long hand forward 5 minutes" }).click();
    else await page.getByRole("button", { name: h < wh ? "Short hand forward one hour" : "Short hand back one hour" }).click();
  }
  await done.click();
  return true;
}

/**
 * Close any "New badge!" celebrations (some badges depend on the day or the time of day the
 * test runs, so one can appear over a finished lesson).
 */
export async function dismissBadges(page) {
  const party = page.getByRole("dialog", { name: /^(New|Secret) badge!$/ }); // BDG-05
  await page.waitForTimeout(1800); // a celebration opens shortly after the lesson ends
  for (let i = 0; i < 20 && (await party.isVisible()); i++) {
    await party
      .getByRole("button")
      .first()
      .click({ timeout: 3000 })
      .catch(() => {});
    await page.waitForTimeout(900); // the badge flies to the book
  }
}
