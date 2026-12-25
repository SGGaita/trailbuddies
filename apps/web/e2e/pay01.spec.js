import { expect, test } from "@playwright/test";
import { noSideScroll, passGate, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// PAY-01: staff make plans, prices and discounts in /admin/plans; families see them behind the
// parent gate. Only a family plan can be free, and nothing can be bought yet.
test.describe.configure({ timeout: 180_000 });
const STEVE = "steve@trailbuddies.africa";

async function device(browser, srv, email, testInfo) {
  const { viewport, isMobile, hasTouch } = testInfo.project.use;
  const context = await browser.newContext({ viewport, isMobile, hasTouch });
  await fakeApi(context, srv);
  const page = await context.newPage();
  watchErrors(page, [/Failed to load resource/]);
  await page.goto("/start/account");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(page).not.toHaveURL(/\/auth\/verify/);
  return page;
}

test("staff set plans, prices and a discount, and a parent sees them", async ({ browser }, testInfo) => {
  const srv = seedServer(newServer());
  const g = await device(browser, srv, "grace@example.com", testInfo);
  await g.goto("/family/plans");
  await expect(g.getByRole("heading", { name: "Grown-ups only" })).toBeVisible(); // PAY-07
  await passGate(g);
  await expect(g.getByText("There are no plans to choose from yet", { exact: false })).toBeVisible();

  const s = await device(browser, srv, STEVE, testInfo);
  await s.goto("/admin");
  await s.getByRole("link", { name: "Plans & prices" }).click();
  await expect(s.getByRole("heading", { name: "Plans & prices" })).toBeVisible();

  // A plan without a price can't be published.
  await s.getByRole("button", { name: "Publish Family", exact: true }).click();
  await expect(s.getByText("Family: Add a price before publishing it.")).toBeVisible();

  // Prices in two currencies, a trial and what's in it.
  await s.getByRole("button", { name: "Edit Family", exact: true }).click();
  const d = s.getByRole("dialog");
  await d.getByLabel("Price a month").fill("free");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(d.getByText("A price is a number above zero", { exact: false })).toBeVisible();
  await d.getByLabel("Price a month").fill("590");
  await d.getByLabel("Price a year").fill("4,900");
  await d.getByRole("button", { name: "+ Add a currency" }).click();
  await d.locator('[data-price="USD"]').getByLabel("Price a month").fill("4.99");
  await d.getByLabel("Free trial, in days").fill("14");
  await d.getByLabel("Other things in the plan, one per line").fill("All games\nOffline downloads");
  await noSideScroll(s);
  await shot(s, testInfo, "pay01-plan-dialog");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(s.getByText("Family saved.")).toBeVisible();
  await expect(s.locator('[data-plan="family"]')).toContainText("KSh 590 a month");
  expect(srv.plans[1].prices).toEqual([
    { currency: "KES", month: 59000, year: 490000 },
    { currency: "USD", month: 499, year: null },
  ]);
  await s.getByRole("button", { name: "Publish Family", exact: true }).click();
  await expect(s.getByRole("dialog")).toContainText("Families on this plan now: 1");
  await s.getByRole("dialog").getByRole("button", { name: "Publish", exact: true }).click();
  await expect(s.getByText("Family is published.")).toBeVisible();
  await s.getByRole("button", { name: "Publish Free", exact: true }).click();
  await s.getByRole("dialog").getByRole("button", { name: "Publish", exact: true }).click();
  await expect(s.getByText("Free is published.")).toBeVisible();

  // Classroom plans are never free: there's no Free choice and no trial.
  await s.getByRole("button", { name: "New plan" }).click();
  await expect(d.getByRole("button", { name: "Free", exact: true })).toBeVisible();
  await d.getByRole("button", { name: "Classrooms" }).click();
  await expect(d.getByRole("button", { name: "Free", exact: true })).toHaveCount(0);
  await expect(d.getByLabel("Free trial, in days")).toHaveCount(0);
  await d.getByLabel("Plan name").fill("School");
  await d.getByLabel("Price a year").fill("0");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(d.getByText("A price is a number above zero", { exact: false })).toBeVisible();
  await d.getByLabel("Price a year").fill("12,000");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(s.getByText("School added as a draft.")).toBeVisible();

  // Deleting a draft asks first.
  await s.getByRole("button", { name: "Delete Classroom", exact: true }).click();
  await d.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(s.getByText("Classroom deleted.")).toBeVisible();
  await expect(s.locator('[data-plan="classroom"]')).toHaveCount(0);

  // 20% off for everyone, and one with a code that families never see.
  await s.getByRole("button", { name: "New discount" }).click();
  await d.getByLabel("Discount name, shown to families").fill("Launch offer");
  await d.getByLabel("Percent off").fill("100");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(d.getByText("A percentage is a whole number from 1 to 90.")).toBeVisible();
  await d.getByLabel("Percent off").fill("20");
  await shot(s, testInfo, "pay01-discount-dialog");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(s.getByText("Launch offer saved.")).toBeVisible();
  await s.getByRole("button", { name: "New discount" }).click();
  await d.getByLabel("Discount name, shown to families").fill("Friends");
  await d.getByLabel("Percent off").fill("50");
  await d.getByRole("button", { name: "People with a code" }).click();
  await d.getByLabel("Code", { exact: true }).fill("friends");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(s.locator("[data-discount]").first()).toContainText("Code FRIENDS");
  await expect(s.locator('[data-plan="family"]')).toContainText("KSh 472 a month");
  await noSideScroll(s);
  await s.evaluate(() => scrollTo(0, 0));
  await shot(s, testInfo, "pay01-admin");
  await s.locator("[data-discount]").last().scrollIntoViewIfNeeded();
  await shot(s, testInfo, "pay01-admin-discounts");

  // Grace opens Plans from Settings: her plan is marked, with today's price and no way to pay.
  await g.goto("/family/settings");
  await passGate(g);
  await g.getByRole("link", { name: "See plans" }).click();
  await expect(g).toHaveURL(/\/family\/plans$/);
  await passGate(g);
  const mine = g.locator('[data-plan="family"]');
  await expect(mine).toContainText("Your plan");
  await expect(mine).toContainText("KSh 3,920 a year");
  await expect(mine).toContainText("Launch offer: 20% off");
  await expect(mine).toContainText("Up to 6 learners");
  await expect(g.locator('[data-plan="free"]')).not.toContainText("Your plan");
  await expect(g.locator('[data-plan="school"]')).toHaveCount(0);
  await expect(g.getByText("Friends")).toHaveCount(0);
  await noSideScroll(g);
  await shot(g, testInfo, "pay01-family");
  await g.getByRole("button", { name: "Monthly" }).click();
  await expect(mine).toContainText("KSh 472 a month");
  expect([...g.errors, ...s.errors]).toEqual([]);
});

test("an editor can't open Plans & prices", async ({ browser }, testInfo) => {
  const srv = newServer();
  srv.staff["wanjiru@trailbuddies.africa"] = { role: "editor", invited_by: STEVE };
  const w = await device(browser, srv, "wanjiru@trailbuddies.africa", testInfo);
  await w.goto("/admin/plans");
  await expect(w.getByRole("link", { name: "Content", exact: true })).toBeVisible();
  await expect(w.getByRole("link", { name: "Plans & prices" })).toHaveCount(0);
  await expect(w.getByRole("heading", { name: "Plans & prices" })).toHaveCount(0);
});
