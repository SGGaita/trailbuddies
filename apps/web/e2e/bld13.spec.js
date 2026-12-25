import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// BLD-13 Organise my library: categories, dragging lessons into them, the menu for phones and
// keyboards, and the grouping and order on a second device.

test.describe.configure({ timeout: 150_000 });

const TITLES = ["Our Farm", "Spellings", "Shapes walk", "Our Pets"];
function world() {
  const srv = seedServer(newServer());
  TITLES.forEach((title, i) => {
    const id = `01JB0000000000000000000P0${i + 1}`;
    srv.lessons[id] = {
      id,
      family_id: "F1",
      title,
      template: "learn",
      cards: [["Cow", "🐄"], ["Hen", "🐔"], ["Bee", "🐝"]].map(([label, emoji], k) => ({ id: `c${k}`, label, emoji })),
      assigned: [],
      version: 1,
      options: {},
      updated_at: "2026-11-01T10:00:00Z",
    };
  });
  return srv;
}
async function device(browser, srv, info) {
  const { viewport, isMobile, hasTouch } = info.project.use;
  const context = await browser.newContext({ viewport, isMobile, hasTouch });
  await fakeApi(context, srv);
  const page = await context.newPage();
  watchErrors(page, [/Failed to load resource/]);
  await page.goto("/start/account");
  await page.getByLabel("Email address").fill("grace@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(page).not.toHaveURL(/\/auth\/verify/);
  await settled(page);
  await page.goto("/family/create");
  await passGate(page);
  await expect(page.locator("[data-lesson]")).toHaveCount(4);
  return page;
}
const box = (page, name) => page.locator(`[data-category][data-name="${name}"]`);
const inside = (page, name) => box(page, name).locator("[data-lesson]").evaluateAll((els) => els.map((e) => e.getAttribute("data-title")));

async function drag(page, title, to, { y = 0.5 } = {}) {
  const from = page.locator(`[data-drag="${title}"]`);
  // Nothing on top of it: dialogs and menus have closed, and it is clear of the phone's bottom bar.
  await expect(page.locator(".MuiBackdrop-root")).toHaveCount(0);
  await from.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 14, a.y + a.height / 2 + 6, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * y, { steps: 10 });
}

test("scenario 1: lessons dragged into Term 1 keep their group and order, here and on another device", async ({ browser }, testInfo) => {
  const srv = world();
  const page = await device(browser, srv, testInfo);
  await page.getByRole("button", { name: "New category" }).click();
  await page.getByLabel("Category name").fill("Term 1");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(box(page, "Term 1")).toContainText("Nothing here yet");
  expect(await inside(page, "No category")).toEqual(["Our Pets", "Shapes walk", "Spellings", "Our Farm"]);

  await drag(page, "Our Pets", box(page, "Term 1"));
  await expect(box(page, "Term 1")).toHaveCSS("border-top-style", "solid");
  await shot(page, testInfo, "bld13-drag");
  await page.mouse.up();
  await expect.poll(() => inside(page, "Term 1")).toEqual(["Our Pets"]);
  // Dropped on a lesson: it takes that lesson's place. The page doesn't open the lesson.
  await drag(page, "Shapes walk", box(page, "Term 1").locator("[data-lesson]").first());
  await page.mouse.up();
  await expect.poll(() => inside(page, "Term 1")).toEqual(["Shapes walk", "Our Pets"]);
  await expect(page).toHaveURL(/\/family\/create$/);

  // On a phone or with a keyboard: the lesson's menu.
  await page.getByRole("button", { name: "Move Spellings" }).click();
  await page.getByRole("menuitem", { name: "Term 1" }).click();
  await expect.poll(() => inside(page, "Term 1")).toEqual(["Shapes walk", "Our Pets", "Spellings"]);
  await page.getByRole("button", { name: "Move Spellings" }).click();
  await shot(page, testInfo, "bld13-menu");
  await page.getByRole("menuitem", { name: "Move up" }).click();
  await expect.poll(() => inside(page, "Term 1")).toEqual(["Shapes walk", "Spellings", "Our Pets"]);
  await noSideScroll(page);
  await shot(page, testInfo, "bld13-library");

  // Saved on the server, lessons untouched, and the same on another device.
  await expect.poll(() => srv.families.F1.settings.library?.categories[0]?.lessons.length).toBe(3);
  expect(Object.values(srv.lessons).every((l) => l.version === 1)).toBe(true);
  const other = await device(browser, srv, testInfo);
  expect(await inside(other, "Term 1")).toEqual(["Shapes walk", "Spellings", "Our Pets"]);
  expect(await inside(other, "No category")).toEqual(["Our Farm"]);
  expect([...page.errors, ...other.errors]).toEqual([]);
});

test("categories can be renamed, moved and deleted; their lessons are kept", async ({ page }, testInfo) => {
  watchErrors(page, [/Failed to load resource/]);
  await demo(page);
  await page.goto("/family/create");
  await passGate(page);
  // Without categories the list looks as before.
  await expect(page.getByText("Around our house")).toBeVisible();
  await expect(page.getByText("No category")).toHaveCount(0);
  await page.getByRole("button", { name: "Move Around our house" }).click();
  await page.getByRole("menuitem", { name: "New category…" }).click();
  await page.getByLabel("Category name").fill("Home");
  await page.keyboard.press("Enter");
  await expect.poll(() => inside(page, "Home")).toEqual(["Around our house"]);

  await page.getByRole("button", { name: "New category" }).click();
  await page.getByLabel("Category name").fill("home");
  await expect(page.getByText("You already have a category with that name.")).toBeVisible();
  await page.getByLabel("Category name").fill("School");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Change School" }).click();
  await page.getByRole("menuitem", { name: "Move up" }).click();
  await expect(page.locator("[data-category] h3").first()).toHaveText("School");

  await page.getByRole("button", { name: "Change Home" }).click();
  await page.getByRole("menuitem", { name: "Rename category" }).click();
  await page.getByLabel("Category name").fill("Weekends");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await settled(page);
  await page.reload();
  await passGate(page);
  await expect.poll(() => inside(page, "Weekends")).toEqual(["Around our house"]);
  await page.getByRole("button", { name: "Change Weekends" }).click();
  await page.getByRole("menuitem", { name: "Delete category" }).click();
  await page.getByRole("button", { name: "Delete category" }).click();
  await expect.poll(() => inside(page, "No category")).toEqual(["Around our house"]);
  await noSideScroll(page);
  expect(page.errors).toEqual([]);
});
