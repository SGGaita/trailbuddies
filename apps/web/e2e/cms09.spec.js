import { expect, test } from "@playwright/test";
import { noSideScroll, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer } from "./fakeApi.js";

// CMS-09: every spoken line in one list, by buddy, with filters and search.
const STEVE = "steve@trailbuddies.africa";

test("voice lines: counts per buddy, missing for Tumi, search, lines with a gap", async ({ browser }, testInfo) => {
  const srv = newServer();
  const context = await browser.newContext();
  await fakeApi(context, srv);
  const s = await context.newPage();
  watchErrors(s, [/Failed to load resource/]);
  await s.goto("/start/account");
  await s.getByLabel("Email address").fill(STEVE);
  await s.getByRole("button", { name: "Email me a sign-in link" }).click();
  await s.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(s).not.toHaveURL(/\/auth\/verify/);
  await s.goto("/admin");
  await s.getByRole("link", { name: "Voices & sounds" }).first().click();
  await expect(s.getByRole("heading", { name: "Voice lines" })).toBeVisible();

  const counts = s.getByTestId("voice-counts");
  for (const b of ["Zip", "Tumi", "Jumbo", "Kiki"]) await expect(counts).toContainText(new RegExp(`${b}: 0 of \\d+`));
  const row = s.locator("[data-line]").first();
  await expect(row.locator('[data-rec="no"]').first()).toBeVisible();
  await settled(s);
  await noSideScroll(s);
  await shot(s, testInfo, "cms09-lines");

  // Missing for Tumi, with the count.
  await s.getByRole("combobox", { name: "Show" }).click();
  await s.getByRole("option", { name: "Missing for Tumi" }).click();
  await expect(s.getByTestId("voice-shown")).toContainText(/\d+ lines · 0 of \d+ lines recorded for Tumi/);
  // Tumi's list never shows another buddy's own lines.
  await expect(s.locator('[data-line^="buddy.zip/"]')).toHaveCount(0);

  // Search.
  await s.getByLabel("Search the words").fill("moo");
  await expect(s.locator("[data-line]").first()).toContainText(/moo/i);

  // Lines with a gap.
  await s.getByLabel("Search the words").fill("");
  await s.getByRole("combobox", { name: "Show" }).click();
  await s.getByRole("option", { name: "Lines with a gap" }).click();
  await expect(s.locator("[data-line]").first().locator("[data-gap]")).toContainText("Needs the word recorded too");
  expect(s.errors).toEqual([]);
});
