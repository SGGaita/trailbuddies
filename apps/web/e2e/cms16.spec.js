import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { noSideScroll, passGate, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// CMS-16: staff upload the logo, wordmark, app icon, splash art and nav icons in /admin; once
// approved and published, every device shows them (offline too). ONB-15: the launch splash.
test.describe.configure({ timeout: 120_000 });
const STEVE = "steve@trailbuddies.africa";
const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));

test("staff upload brand pictures; devices show them after publishing", async ({ browser }, testInfo) => {
  const srv = seedServer(newServer());
  const staff = await browser.newContext();
  await fakeApi(staff, srv);
  const s = await staff.newPage();
  watchErrors(s, [/Failed to load resource/]);
  await s.goto("/start/account");
  await s.getByLabel("Email address").fill(STEVE);
  await s.getByRole("button", { name: "Email me a sign-in link" }).click();
  await s.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(s).not.toHaveURL(/\/auth\/verify/);
  await s.goto("/admin");
  await s.getByRole("button", { name: "Import the content" }).click();
  await expect(s.getByText("Imported as version 1", { exact: false })).toBeVisible();
  await s.getByRole("link", { name: "Logo & icons" }).click();
  await expect(s.getByRole("heading", { name: "Logo, icons and splash" })).toBeVisible();
  for (const name of ["Logo", "Wordmark", "App icon", "Splash picture"]) await expect(s.locator("[data-brand-slot]").filter({ hasText: name }).first()).toContainText("Built-in");
  await expect(s.getByRole("region", { name: "Children's menu" }).locator("[data-brand-slot]")).toHaveCount(6);

  // Too small, or not PNG/WebP: refused with the reason.
  const icon = s.locator('[data-brand-slot="icon"]');
  await icon.locator('[data-brand-upload="icon"]').setInputFiles({ name: "tiny.png", mimeType: "image/png", buffer: fixture("tiny.png") });
  await expect(icon.getByRole("alert")).toContainText("too small");
  await icon.locator('[data-brand-upload="icon"]').setInputFiles({ name: "dog.jpg", mimeType: "image/jpeg", buffer: fixture("dog-with-gps.jpg") });
  await expect(icon.getByRole("alert")).toContainText("PNG or WebP");

  // A logo and the children's Games icon go into the draft, waiting for approval.
  const logo = s.locator('[data-brand-slot="logo"]');
  await logo.locator('[data-brand-upload="logo"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: fixture("logo.png") });
  await expect(logo).toContainText("Uploaded", { timeout: 30_000 });
  await expect(logo).toContainText("Waiting for approval");
  await expect(logo).toContainText("Not published yet");
  const games = s.locator('[data-brand-slot="learner.games"]');
  await games.locator('[data-brand-upload="learner.games"]').setInputFiles({ name: "games.png", mimeType: "image/png", buffer: fixture("nav-icon.png") });
  await expect(games).toContainText("Uploaded", { timeout: 30_000 });
  expect(Object.keys(srv.brandDraft).sort()).toEqual(["learner.games", "logo"]);
  // Kept as PNG or WebP with their see-through backgrounds.
  for (const v of Object.values(srv.brandDraft)) expect(["image/png", "image/webp"]).toContain(srv.media[v.asset].type);
  await settled(s);
  await noSideScroll(s);
  await shot(s, testInfo, "cms16-admin");

  // Steve is the only one on the team: he publishes his own changes without a review, and
  // the change log says so.
  for (const v of Object.values(srv.brandDraft)) srv.contentAssets[v.asset].approval = "approved";
  // CMS-17: a unit edit that isn't ready yet is held back; only the brand pictures go out.
  await s.getByRole("link", { name: "Content" }).first().click();
  await s.locator('[data-unit="wild-animals"]').click();
  await s.getByLabel("Summary").fill("Not ready yet.");
  await s.getByRole("button", { name: "Save to draft" }).click();
  await expect(s.getByText("Saved to the draft", { exact: false })).toBeVisible();
  await s.getByRole("link", { name: "Review & publish" }).first().click();
  const picks = s.getByTestId("pick-list");
  await expect(picks).toContainText("2 of 2 changes");
  await picks.getByRole("checkbox", { name: /Include Wild animals/ }).uncheck();
  await expect(picks).toContainText("1 of 2 changes");
  await expect(picks.locator('[data-change="unit:wild-animals"]')).toContainText("Held back");
  await expect(s.locator('[data-doc="unit:wild-animals"]')).toHaveCount(0); // not in the side-by-side
  await picks.scrollIntoViewIfNeeded();
  await shot(s, testInfo, "cms17-pick");
  await expect(s.getByText("Logo, icons and splash").first()).toBeVisible();
  await s.getByRole("textbox", { name: "What changed" }).fill("New logo and Games icon");
  await s.getByRole("button", { name: "Publish without a review" }).click();
  const dlg = s.getByRole("dialog", { name: "Publish your own changes?" });
  await expect(dlg).toContainText("Publishing 1 of 2 changes. 1 held back stay in the draft.");
  await shot(s, testInfo, "cms16-publish-alone");
  await dlg.getByRole("button", { name: "Publish now" }).click();
  await expect(s.getByText(/is published/)).toBeVisible();
  await expect(s.getByText(/without a review/)).toBeVisible();
  expect(srv.manifest.preview.brand?.file).toMatch(/^brand\./);
  // The held-back unit edit is still in the next draft, still held back.
  await expect(picks).toContainText("0 of 1 changes");
  expect(srv.cms.live.units["wild-animals"].summary).not.toBe("Not ready yet.");
  expect(srv.cms.draft.units["wild-animals"].summary).toBe("Not ready yet.");
  expect(s.errors).toEqual([]);
  await staff.close();

  // Published: a child's device picks them up and shows them from then on.
  const device = await browser.newContext();
  await fakeApi(device, srv);
  const p = await device.newPage();
  // A signed-in family device (the demo family has no server, so keeps the built-in look).
  await p.goto("/start/account");
  await p.getByLabel("Email address").fill("grace@example.com");
  await p.getByRole("button", { name: "Email me a sign-in link" }).click();
  await p.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(p).toHaveURL(/\/play$/);
  // No reload needed: the pictures show as soon as they have downloaded.
  await expect.poll(() => p.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open("trailbuddies-content");
    r.onsuccess = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains("brand")) return ok(0);
      const c = db.transaction("brand").objectStore("brand").count();
      c.onsuccess = () => ok(c.result);
    };
    r.onerror = () => ok(0);
  })), { timeout: 15_000 }).toBe(2);
  await p.getByRole("button", { name: /Wanjiru/ }).first().click();
  await p.goto("/play/more/badges");
  // The published picture replaces the built-in icon (on phones the rail sits in a menu).
  await expect(p.locator('img[data-nav-icon="learner.games"]').first()).toHaveAttribute("src", /^blob:/);
  await shot(p, testInfo, "cms16-nav-icon");
  await device.close();
});

test("the launch splash shows once per visit, then hands over (ONB-15)", async ({ browser }, testInfo) => {
  const srv = newServer();
  const context = await browser.newContext();
  await fakeApi(context, srv);
  const p = await context.newPage();
  await p.goto("/play");
  const splash = p.getByRole("status", { name: "Trailbuddies is loading" });
  await expect(splash).toBeVisible();
  await expect(splash.getByRole("img", { name: "Trailbuddies" })).toBeVisible();
  await shot(p, testInfo, "onb15-splash");
  await expect(splash).toHaveCount(0, { timeout: 10_000 });
  await expect(p.getByRole("heading", { name: /Who's playing|Welcome/ }).first()).toBeVisible();
  // Another page in the same visit: no splash.
  await p.goto("/play");
  await p.waitForTimeout(400);
  await expect(splash).toHaveCount(0);
  // The installed app's icons come from the API (built-in until one is published).
  const icons = await p.evaluate(async () => (await (await fetch("/manifest.webmanifest")).json()).icons.map((i) => i.src));
  expect(icons).toEqual(["/brand-icon/192", "/brand-icon/512", "/brand-icon/maskable-512"]);
  await context.close();
});
