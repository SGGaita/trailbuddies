import { expect, test } from "@playwright/test";
import { noSideScroll, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// ACC-08: the staff style guide shows every colour token and the shared components.

test("staff style guide lists every token and the components", async ({ browser }, testInfo) => {
  const srv = seedServer(newServer());
  const ctx = await browser.newContext();
  await fakeApi(ctx, srv);
  const s = await ctx.newPage();
  watchErrors(s, [/Failed to load resource/]);
  await s.goto("/start/account");
  await s.getByLabel("Email address").fill("steve@trailbuddies.africa");
  await s.getByRole("button", { name: "Email me a sign-in link" }).click();
  await s.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(s).not.toHaveURL(/\/auth\/verify/);
  await s.goto("/admin/style");
  await expect(s.getByRole("heading", { name: "Style guide", level: 1 })).toBeVisible();
  for (const name of ["colors.primary.deep", "roles.surface", "roles.celebrate", "buddyColors.tumi.main", "art.maze.hedge", "brand.playfulPurple"]) {
    await expect(s.locator(`[data-token="${name}"]`)).toBeVisible();
  }
  await expect(s.getByRole("button", { name: "Main action" })).toBeVisible();
  await expect(s.getByRole("alert").first()).toBeVisible();
  await noSideScroll(s);
  await shot(s, testInfo, "acc08-style");
  expect(s.errors).toEqual([]);
  await ctx.close();
});
