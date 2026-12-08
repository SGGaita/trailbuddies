import { expect, test } from "@playwright/test";
import { encodeWav } from "@trailbuddies/domain";
import { noSideScroll, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer } from "./fakeApi.js";

// CMS-10: upload a recording for a line and a buddy; play, replace, remove; bad files refused.
const STEVE = "steve@trailbuddies.africa";
const tone = (seconds) => {
  const rate = 22050;
  const s = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < s.length; i++) s[i] = 0.3 * Math.sin((2 * Math.PI * 440 * i) / rate);
  return Buffer.from(encodeWav(s, rate));
};

test("Jumbo's recording for a line: upload, hear it, replace, remove", async ({ browser }, testInfo) => {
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

  const line = s.locator('[data-line="buddy/greet.first/0"]');
  await line.getByRole("button").first().click();
  const jumbo = line.locator('[data-buddy-rec="jumbo"]');
  await expect(jumbo).toContainText("No recording yet");

  // A file that isn't audio, and one that's too long, are refused with a reason.
  await jumbo.locator('[data-upload="jumbo"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(line.getByRole("alert")).toContainText("Use an MP3, M4A, WAV, OGG or WebM audio file.");
  await jumbo.locator('[data-upload="jumbo"]').setInputFiles({ name: "long.wav", mimeType: "audio/wav", buffer: tone(31) });
  await expect(line.getByRole("alert")).toContainText("longer than 30 seconds");

  // A good one: playable, with its length, in the draft.
  await jumbo.locator('[data-upload="jumbo"]').setInputFiles({ name: "hello.wav", mimeType: "audio/wav", buffer: tone(1.2) });
  await expect(jumbo).toContainText("Recorded");
  await expect(jumbo).toContainText("Not published yet");
  await expect(jumbo.locator("audio")).toHaveCount(1);
  await expect(jumbo).toContainText(/1\.\d+ s/);
  await expect(line.locator('[data-buddy="jumbo"][data-rec="yes"]')).toBeVisible();
  await expect(s.getByTestId("voice-counts")).toContainText(/Jumbo: 1 of \d+/);
  const first = srv.voicesDraft["buddy/greet.first/0"].jumbo.asset;
  // Its saved file is a plain WAV.
  expect(Buffer.from(srv.media[first].bytes).toString("ascii", 0, 4)).toBe("RIFF");
  await settled(s);
  await noSideScroll(s);
  await shot(s, testInfo, "cms10-recording");

  // Replace, then remove. Other buddies keep the device voice.
  await jumbo.locator('[data-upload="jumbo"]').setInputFiles({ name: "hello2.wav", mimeType: "audio/wav", buffer: tone(2) });
  await expect.poll(() => srv.voicesDraft["buddy/greet.first/0"].jumbo.asset).not.toBe(first);
  await expect(line.locator('[data-buddy-rec="zip"]')).toContainText("No recording yet");
  await jumbo.getByRole("button", { name: "Remove" }).click();
  await expect(jumbo).toContainText("No recording yet");
  expect(srv.voicesDraft["buddy/greet.first/0"]).toBeUndefined();
  expect(s.errors).toEqual([]);
});
