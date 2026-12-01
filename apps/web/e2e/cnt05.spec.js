import { expect, test } from "@playwright/test";
import { demo, noSideScroll, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// CNT-05: sixteen subjects on the map, and the content admin brings new ones in as drafts.
test.describe.configure({ timeout: 180_000 });

const NEW = [
  ["plants", "Plant Grove", "Plants around us"],
  ["opposites", "Opposite Bridge", "Big and small"],
  ["transport", "Transport Junction", "Things that go"],
  ["sports", "Sports Stadium", "Let's play!"],
  ["body", "Body Hill", "My body"],
  ["positions", "Hide-and-Seek House", "Up high, down low"],
  ["directions", "Compass Point", "Which way?"],
];

test("the map has sixteen places, and each new island opens its trail", async ({ page }, testInfo) => {
  await demo(page);
  await page.goto("/play");
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map/);
  for (const [, place] of NEW) await expect(page.getByRole("link", { name: new RegExp(place) }).first()).toBeAttached();
  // Phone lists the places as cards; tablet and desktop draw them on the scrolling map.
  await page.getByRole("link", { name: /Compass Point/ }).first().scrollIntoViewIfNeeded();
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "cnt05-map");

  for (const [id, , unit] of NEW) {
    await page.goto(`/play/trail/${id}`);
    await expect(page.locator(`[data-banner]`).first()).toContainText(unit);
  }
  await page.goto("/play/trail/plants");
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "cnt05-plants");
});

test("an admin brings the new trails and units in as drafts", async ({ browser }) => {
  const srv = seedServer(newServer());
  const context = await browser.newContext();
  await fakeApi(context, srv);
  const page = await context.newPage();
  watchErrors(page, [/Failed to load resource/]);
  await page.goto("/start/account");
  await page.getByLabel("Email address").fill("steve@trailbuddies.africa");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(page).not.toHaveURL(/\/auth\/verify/);
  await page.goto("/admin/content");
  await page.getByRole("button", { name: "Import the content" }).click();
  await expect(page.getByText("Imported as version 1", { exact: false })).toBeVisible();
  // Everything bundled is in: nothing to bring in.
  await expect(page.locator("[data-new-content]")).toHaveCount(0);

  // As if the content had been imported before this release: take the new islands out.
  const ids = new Set(NEW.map(([id]) => id));
  const live = srv.cms.live;
  let removed = 0;
  for (const s of live.catalogue.subjects.filter((x) => ids.has(x.id)))
    for (const u of s.units) {
      delete live.units[u.id];
      removed += 1;
    }
  live.catalogue.subjects = live.catalogue.subjects.filter((x) => !ids.has(x.id));
  await page.reload();
  const card = page.locator("[data-new-content]");
  await expect(card).toContainText(`7 new trails and ${removed} new units`);
  await card.getByRole("button", { name: "Bring in new trails and units" }).click();
  await expect(page.getByText(`Brought in 7 trails and ${removed} units as drafts.`)).toBeVisible();
  await expect(card).toHaveCount(0);
  const plants = srv.cms.draft.catalogue.subjects.find((s) => s.id === "plants");
  expect(plants.units[0]).toEqual(expect.objectContaining({ id: "plants-around-us", status: "draft" }));
  expect(plants.units.every((u) => u.status === "draft")).toBe(true);
  expect(srv.cms.draft.units["plants-around-us"].status).toBe("draft");
  // The trail shows in the library, waiting for review.
  await expect(page.locator('[data-subject="plants"]')).toBeVisible();
});
