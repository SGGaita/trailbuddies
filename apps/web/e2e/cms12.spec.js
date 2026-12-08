import { expect, test } from "@playwright/test";
import { encodeWav, voiceLines, wordsHash } from "@trailbuddies/domain";
import { ALL_UNITS_LIST, buddyScripts } from "@trailbuddies/content";
import { en } from "@trailbuddies/i18n";
import { shot } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// CMS-12: published recordings and sounds download to the device and play there, offline too;
// a line without a recording keeps the device voice.
const tone = (seconds) => {
  const rate = 22050;
  const s = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < s.length; i++) s[i] = 0.2 * Math.sin((2 * Math.PI * 440 * i) / rate);
  return Buffer.from(encodeWav(s, rate));
};

/** A recorded voice (Tumi, every line without a gap but the first lesson-done line) and a "right" sound. */
function publish(srv) {
  const add = (id, seconds) => {
    srv.contentAssets[id] = { status: "ready", approval: "approved", kind: seconds < 1 ? "sound" : null, seconds };
    srv.media[id] = { family: null, kind: "content", type: "audio/wav", bytes: tone(seconds), status: "ready" };
  };
  add("v-tumi", 1.2);
  add("s-right", 0.4);
  srv.voicesLive = {};
  const lines = voiceLines({ scripts: buddyScripts("en"), units: ALL_UNITS_LIST, screens: en });
  for (const l of lines)
    if (!l.gaps.length && l.kind !== "word" && l.id !== "buddy/lesson.done/0") srv.voicesLive[l.id] = { tumi: { asset: "v-tumi", hash: wordsHash(l.text), seconds: 1.2 } };
  srv.soundsLive = { right: { asset: "s-right", seconds: 0.4 } };
  const voices = { schema: "voices/1", buddy: "tumi", recordings: Object.fromEntries(Object.entries(srv.voicesLive).map(([k, v]) => [k, v.tumi])) };
  srv.packs["voices-tumi.00000000000000aa.json"] = { ...voices, hash: "00000000000000aa" };
  srv.packs["sounds.00000000000000bb.json"] = { schema: "sounds/1", sounds: srv.soundsLive, hash: "00000000000000bb" };
  srv.manifest.preview = {
    schema: "packs/1",
    release: "2027.03.cms2",
    channel: "preview",
    packs: [],
    voices: { tumi: { hash: "00000000000000aa", file: "voices-tumi.00000000000000aa.json", count: Object.keys(srv.voicesLive).length, seconds: 9 } },
    sounds: { hash: "00000000000000bb", file: "sounds.00000000000000bb.json" },
  };
}

test("Tumi's recordings and the right sound play on the device, offline too", async ({ page, context }, testInfo) => {
  test.setTimeout(90_000);
  const srv = seedServer(newServer());
  publish(srv);
  await fakeApi(context, srv);
  // Note what plays instead of making a noise: audio files by src, the device voice by text.
  await context.addInitScript(() => {
    window.__played = [];
    window.__said = [];
    HTMLMediaElement.prototype.play = function () {
      window.__played.push(this.src);
      return Promise.resolve();
    };
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => window.__said.push(u.text);
    localStorage.setItem("tb_e2e", "1");
  });
  const fetched = [];
  page.on("request", (r) => r.url().includes("/api/content/assets/") && fetched.push(r.url()));

  await page.goto("/start/account");
  await page.getByLabel("Email address").fill("grace@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(page).toHaveURL(/\/play$/);
  await page.reload(); // the app checks for new content when it starts

  // Both files arrive on the device (Tumi is Wanjiru's buddy; nobody here has Zip's recordings).
  const kept = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const open = indexedDB.open("trailbuddies-content");
          open.onsuccess = () => {
            const db = open.result;
            if (!db.objectStoreNames.contains("audio")) return resolve([]);
            const all = db.transaction("audio").objectStore("audio").getAllKeys();
            all.onsuccess = () => resolve(all.result.sort());
          };
          open.onerror = () => resolve([]);
        }),
    );
  await expect.poll(kept, { timeout: 15_000 }).toEqual(["s-right", "v-tumi"]);

  // Offline from here: the files can't be fetched any more, so what plays comes from the device.
  await context.route("**/api/content/**", (r) => r.abort());
  fetched.length = 0;
  await page.goto("/play");
  await page.getByRole("button", { name: /Wanjiru/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);
  await page.goto("/play/trail/numbers");
  await page.getByRole("button", { name: "Next lesson" }).click();
  await page.getByRole("button", { name: "Let's go!" }).click();
  const go = page.getByRole("button", { name: "Let's play!" });
  const answer = page.locator('[data-answer="yes"]').first();
  await expect(go.or(answer)).toBeVisible();
  if (await go.isVisible()) await go.click();
  await answer.click();
  // Tumi's recording and the published right sound both play, from files kept on the device.
  await expect.poll(() => page.evaluate(() => new Set(window.__played.filter((s) => s.startsWith("blob:"))).size)).toBe(2);
  expect(fetched).toEqual([]);
  // Lines with a gap (the item's word) still use the device voice.
  await expect.poll(() => page.evaluate(() => window.__said.length)).toBeGreaterThan(0);
  await shot(page, testInfo, "cms12-lesson");
});
