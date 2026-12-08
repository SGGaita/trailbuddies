import { expect, test } from "@playwright/test";
import { encodeWav } from "@trailbuddies/domain";
import { noSideScroll, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer } from "./fakeApi.js";

// CMS-11: a slot for every sound; replace with a kind sound, reset to built-in.
const STEVE = "steve@trailbuddies.africa";
const tone = (seconds, amp) => {
  const rate = 22050;
  const s = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < s.length; i++) s[i] = amp * Math.sin((2 * Math.PI * 660 * i) / rate);
  return Buffer.from(encodeWav(s, rate));
};

test("sound effects: every slot, refuse long or loud, replace wrong answer, reset", async ({ browser }, testInfo) => {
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
  await s.goto("/admin/voices");
  await s.getByRole("link", { name: "Sound effects" }).click();
  await expect(s.getByRole("heading", { name: "Sound effects" })).toBeVisible();

  for (const name of ["Right answer", "Wrong answer", "Lesson done", "Trophy", "New badge", "Unit unlocked", "Treasure earned", "Button tap", "Game start", "Game win"])
    await expect(s.locator("[data-slot]").filter({ hasText: name })).toContainText("Built-in");
  const miss = s.locator('[data-slot="miss"]');
  await miss.getByRole("button", { name: "Play" }).click();

  // Too long, then too loud: refused with the reason.
  await miss.locator('[data-upload="miss"]').setInputFiles({ name: "long.wav", mimeType: "audio/wav", buffer: tone(4, 0.2) });
  await expect(miss.getByRole("alert")).toContainText("at most 3 seconds");
  await miss.locator('[data-upload="miss"]').setInputFiles({ name: "loud.wav", mimeType: "audio/wav", buffer: tone(1, 0.98) });
  await expect(miss.getByRole("alert")).toContainText("too loud");

  // A kind one replaces the built-in sound, in the draft.
  await miss.locator('[data-upload="miss"]').setInputFiles({ name: "boop.wav", mimeType: "audio/wav", buffer: tone(0.5, 0.2) });
  await expect(miss).toContainText("Upload");
  await expect(miss).toContainText("Not published yet");
  await expect(miss.locator("audio")).toHaveCount(1);
  expect(srv.soundsDraft.miss.asset).toBeTruthy();
  await settled(s);
  await noSideScroll(s);
  await shot(s, testInfo, "cms11-sounds");

  await miss.getByRole("button", { name: "Reset to built-in" }).click();
  await expect(miss).toContainText("Built-in");
  expect(srv.soundsDraft.miss).toBeUndefined();
  expect(s.errors).toEqual([]);
});
