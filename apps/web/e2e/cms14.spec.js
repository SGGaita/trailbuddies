import { expect, test } from "@playwright/test";
import { noSideScroll, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer } from "./fakeApi.js";

// CMS-14: the owner reviews every unit one by one; children keep playing meanwhile.
test.describe.configure({ timeout: 180_000 });
const STEVE = "steve@trailbuddies.africa";

test("start reviewing, mark units one by one, filter, and an edit puts a unit back", async ({ browser }, testInfo) => {
  const srv = newServer();
  const context = await browser.newContext();
  await fakeApi(context, srv);
  const s = await context.newPage();
  watchErrors(s, [/Failed to load resource/]);
  await s.goto("/start/account");
  await s.getByLabel("Email address").fill(STEVE);
  await s.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(s.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await s.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(s).not.toHaveURL(/\/auth\/verify/);
  await s.goto("/admin");
  await s.getByRole("button", { name: "Import the content" }).click();
  await expect(s.getByText("Imported as version 1", { exact: false })).toBeVisible();

  const list = s.getByTestId("checklist");
  await expect(list).toContainText("Review every unit");
  await expect(list).toContainText(/0 of \d+ units look good/);
  const all = Number((await list.textContent()).match(/0 of (\d+) units/)[1]);
  expect(all).toBeGreaterThan(50);
  await settled(s);
  await noSideScroll(s);
  await shot(s, testInfo, "cms14-list");

  // One by one, in trail order.
  await list.getByRole("link", { name: "Start reviewing" }).click();
  const card = s.getByTestId("review-check");
  await expect(card).toContainText(`Unit 1 of ${all}`);
  await expect(card.locator('[data-check="to-review"]')).toBeVisible();
  const first = new URL(s.url()).searchParams.get("id");
  await card.getByRole("button", { name: "Looks good" }).click();
  await expect(card.locator('[data-check="ok"]')).toBeVisible();
  await settled(s);
  await shot(s, testInfo, "cms14-unit");
  await card.getByRole("link", { name: /^Next: / }).click();
  await expect(card).toContainText(`Unit 2 of ${all}`);
  const second = new URL(s.url()).searchParams.get("id");
  expect(second).not.toBe(first);

  // Needs changes asks what.
  await card.getByRole("button", { name: "Needs changes" }).click();
  await expect(card.getByRole("button", { name: "Save: needs changes" })).toBeDisabled();
  await card.getByLabel("What needs changing?").fill("The fact about five is wrong.");
  await card.getByRole("button", { name: "Save: needs changes" }).click();
  await expect(card.locator('[data-check="changes"]')).toBeVisible();
  expect(srv.cms.checks[second]).toMatchObject({ state: "changes", note: "The fact about five is wrong." });

  // Back in the library: counts, filters, carry on.
  await s.goto("/admin/content");
  await expect(list).toContainText(`1 of ${all} units look good`);
  await list.getByRole("button", { name: "Needs changes (1)" }).click();
  await expect(s.locator("[data-unit]")).toHaveCount(1);
  await expect(s.locator(`[data-unit="${second}"]`)).toBeVisible();
  await list.getByRole("button", { name: "All" }).click();
  await expect(list.getByRole("link", { name: "Carry on reviewing" })).toBeVisible();

  // Checking never hides a unit from children: its status is unchanged.
  expect(srv.cms.live.units[first].status).toBe("ready");

  // Editing a checked unit puts it back on the list.
  await s.goto(`/admin/content/unit?id=${first}`);
  await expect(s.getByTestId("review-check").locator('[data-check="ok"]')).toBeVisible();
  await s.getByLabel("Summary").fill("A new summary for review.");
  await s.getByRole("button", { name: "Save to draft" }).click();
  await expect(s.getByTestId("review-check").locator('[data-check="to-review"]')).toBeVisible();
  expect(s.errors).toEqual([]);
});
