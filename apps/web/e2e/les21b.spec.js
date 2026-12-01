import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer } from "./fakeApi.js";

// LES-21 part 2: staff draw scene-hunt regions in /admin; a market scene for Colour Garden.
test.describe.configure({ timeout: 180_000 });

const ALLOW = [/Failed to load resource/];
const STEVE = "steve@trailbuddies.africa";
const PHOTO = new URL("./fixtures/dog-with-gps.jpg", import.meta.url).pathname;

async function staff(browser, srv) {
  const context = await browser.newContext();
  await fakeApi(context, srv);
  const page = await context.newPage();
  watchErrors(page, ALLOW);
  await page.addInitScript(() => {
    globalThis.__tbImageCheck = async () => ({ faces: 0, flagged: false, reason: null, scores: { porn: 0.01 } });
  });
  await page.goto("/start/account");
  await page.getByLabel("Email address").fill(STEVE);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(page).not.toHaveURL(/\/auth\/verify/);
  return page;
}

test("staff draw a region on a scene, name it, add an uploaded scene and save", async ({ browser }, testInfo) => {
  const srv = newServer();
  const s = await staff(browser, srv);
  await s.goto("/admin");
  await s.getByRole("button", { name: "Import the content" }).click();
  await expect(s.getByText("Imported as version 1", { exact: false })).toBeVisible();
  await s.goto("/admin/content/unit?id=shape-hunt-in-town");
  await expect(s.getByRole("heading", { name: "Shape hunt in town" })).toBeVisible();

  const scenes = s.getByTestId("scenes");
  await expect(scenes).toContainText("Scenes to hunt in (1)");
  await expect(scenes.locator("[data-hotspot-row]")).toHaveCount(13);

  // Drag a box over the bench area, call it "bin" and leave it as just a name.
  const canvas = scenes.getByTestId("scene-canvas");
  await canvas.scrollIntoViewIfNeeded();
  const b = await canvas.boundingBox();
  await s.mouse.move(b.x + b.width * 0.02, b.y + b.height * 0.86);
  await s.mouse.down();
  await s.mouse.move(b.x + b.width * 0.1, b.y + b.height * 0.97, { steps: 6 });
  await s.mouse.up();
  const row = scenes.locator("[data-hotspot-row]").last();
  await expect(scenes.locator("[data-hotspot-row]")).toHaveCount(14);
  await row.getByLabel("Name").fill("bin");
  await expect(row).toHaveAttribute("data-hotspot-row", "bin");

  // A circle linked to an item.
  await scenes.getByRole("button", { name: "Circle" }).click();
  await canvas.scrollIntoViewIfNeeded();
  const c = await canvas.boundingBox();
  await s.mouse.move(c.x + c.width * 0.2, c.y + c.height * 0.05);
  await s.mouse.down();
  await s.mouse.move(c.x + c.width * 0.26, c.y + c.height * 0.15, { steps: 6 });
  await s.mouse.up();
  await expect(scenes.locator("[data-hotspot-row]")).toHaveCount(15);
  const sun = scenes.locator("[data-hotspot-row]").last();
  await sun.getByLabel("Name").fill("cloud");
  await sun.getByLabel("Shows").click();
  await s.getByRole("option", { name: "circle" }).click();

  // Upload a second scene picture (kept wide, checked here, waiting for approval).
  await scenes.getByTestId("scene-file").setInputFiles(PHOTO);
  await expect(scenes).toContainText("Scenes to hunt in (2)");
  await expect(scenes).toContainText("Waiting for approval");
  await scenes.getByLabel("What the picture shows (for screen readers)").fill("Our school playground");
  await settled(s);
  await noSideScroll(s);
  await shot(s, testInfo, "les21-admin");

  // A second scene needs at least two regions before it can be saved.
  await expect(s.getByRole("button", { name: "Save to draft" })).toBeDisabled();
  await scenes.getByRole("button", { name: "Remove this scene" }).click();
  await expect(scenes).toContainText("Scenes to hunt in (1)");
  await s.getByRole("button", { name: "Save to draft" }).click();
  await expect(s.getByText("Saved to the draft", { exact: false })).toBeVisible();
  const saved = srv.cms.draft.units["shape-hunt-in-town"].scenes[0].hotspots;
  expect(saved.find((h) => h.id === "bin")).toMatchObject({ label: "bin", shape: "rect" });
  expect(saved.find((h) => h.id === "bin").item).toBeUndefined();
  expect(saved.find((h) => h.id === "cloud")).toMatchObject({ shape: "circle", item: "hunt-circle" });
  expect(s.errors).toEqual([]);
});

test("Colour Garden: find colours at the market", async ({ page }, testInfo) => {
  await demo(page);
  await page.evaluate(() => localStorage.setItem("tb_e2e", "1"));
  await page.goto("/play");
  await page.goto("/play/go?unit=colour-hunt-at-the-market&step=3&preview=1&learner=zawadi");
  await page.getByRole("button", { name: /Let.s play/ }).click({ timeout: 3000 }).catch(() => {});
  const scene = page.locator('[data-scene="market"]');
  await expect(scene).toBeVisible();
  const n = await page.locator("[data-target]").count();
  expect(n).toBeGreaterThanOrEqual(3);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "les21-market");
  for (let k = 1; k <= n; k++) {
    await page.locator('[data-hotspot][data-answer="yes"]').first().click();
    await expect(page.locator('[data-found="yes"]')).toHaveCount(k);
  }
});
