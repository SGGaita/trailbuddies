import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { noSideScroll, passGate, settled, shot, watchErrors } from "./helpers.js";
import { fakeApi, newServer, seedServer } from "./fakeApi.js";

// BLD-14 Desktop Lesson Builder: picture files dropped onto the builder become cards named after
// the files. On a laptop the card being edited sits beside the list.

test.describe.configure({ timeout: 150_000 });
const PHOTO = readFileSync(new URL("./fixtures/dog-with-gps.jpg", import.meta.url)).toString("base64");

async function builder(context, page, { photos = true, flagged = false } = {}) {
  const srv = seedServer(newServer());
  srv.consents.F1.scopes = { progress: true, photos, voice: false };
  await fakeApi(context, srv);
  watchErrors(page, [/Failed to load resource/]);
  await page.addInitScript((f) => {
    globalThis.__tbImageCheck = async () => ({ faces: 0, flagged: f, reason: f ? "nudity" : null, scores: { porn: f ? 0.92 : 0.01 } });
  }, flagged);
  await page.goto("/start/account");
  await page.getByLabel("Email address").fill("grace@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.goto(`/auth/verify?token=${encodeURIComponent(srv.sent.at(-1).token)}`);
  await expect(page).not.toHaveURL(/\/auth\/verify/);
  await settled(page);
  await page.goto("/family/create/lesson");
  await passGate(page);
  await expect(page.getByRole("button", { name: "Add several photos" })).toBeVisible();
  return srv;
}

/** Drag files over the page, then let go. */
async function drop(page, names, during = async () => {}) {
  const data = await page.evaluateHandle(
    ([list, b64]) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const d = new DataTransfer();
      for (const n of list) d.items.add(new File([bytes], n, { type: n.endsWith(".txt") ? "text/plain" : "image/jpeg" }));
      return d;
    },
    [names, PHOTO],
  );
  await page.dispatchEvent("body", "dragover", { dataTransfer: data });
  await expect(page.getByTestId("drop-overlay")).toBeVisible();
  await during();
  await page.dispatchEvent("body", "drop", { dataTransfer: data });
  await expect(page.getByTestId("drop-overlay")).toHaveCount(0);
}
const cards = (page) => page.getByRole("list", { name: /^Cards \(/ }).getByRole("listitem");
const TEN = ["red_apple-2.jpg", "giraffe.jpg", "IMG_4021.jpg", "cow.jpg", "milk.jpg", "school bus.jpg", "tree.jpg", "sun.jpg", "goat.jpg", "drum.jpg"];

test("scenario 1: ten dropped pictures become ten named cards, ready to edit", async ({ context, page }, testInfo) => {
  const srv = await builder(context, page);
  await page.getByLabel("Lesson name").fill("Our words");
  await drop(page, TEN, () => shot(page, testInfo, "bld14-over"));
  await expect(page.getByRole("heading", { name: "Cards (10)" })).toBeVisible({ timeout: 30_000 });
  for (const name of ["Red apple", "Giraffe", "School bus", "Goat"]) await expect(cards(page).filter({ hasText: name })).toHaveCount(1);

  // The camera's name says nothing: that card waits for one, and the lesson waits with it.
  await expect(cards(page).filter({ hasText: "Needs a name" })).toHaveCount(1);
  await expect(page.getByText("1 card still needs a name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next: choose a game" })).toBeDisabled();
  const laptop = testInfo.project.name === "desktop";
  if (!laptop) await cards(page).filter({ hasText: "Needs a name" }).getByText("Needs a name").click();
  await page.getByLabel("Name on the card").fill("Lion");
  if (laptop) {
    // Beside the list: going to another card keeps what was typed.
    await noSideScroll(page);
    await shot(page, testInfo, "bld14-beside");
    // The last card in the list: its panel is on screen without scrolling back up.
    await cards(page).last().getByText("Tree").click();
    await expect(page.getByLabel("Name on the card")).toHaveValue("Tree");
    await expect(page.getByLabel("Name on the card")).toBeInViewport();
    await cards(page).getByText("Goat").click();
    await expect(page.getByLabel("Name on the card")).toHaveValue("Goat");
    await expect(cards(page).filter({ hasText: "Lion" })).toHaveCount(1);
    await page.getByLabel("A fun fact (optional)").fill("Goats love to climb.");
  }
  await page.getByRole("button", { name: "Save card" }).click();
  await expect(cards(page).filter({ hasText: "Needs a name" })).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, testInfo, "bld14-cards");

  await page.getByRole("button", { name: "Next: choose a game" }).click();
  await expect(page.getByRole("heading", { name: "How should it be played?" })).toBeInViewport();
  await page.getByRole("button", { name: "Preview as a child" }).click();
  await expect(page.getByText("Preview: nothing is saved")).toBeVisible();
  // Every photo was made afresh on the device, so none carries where it was taken.
  await expect.poll(() => Object.values(srv.media).filter((m) => m.status === "ready").length, { timeout: 30_000 }).toBe(10);
  for (const m of Object.values(srv.media)) expect(Buffer.from(m.bytes).includes("Exif")).toBe(false);
  expect(page.errors).toEqual([]);
});

test("too many, and files that aren't pictures, are explained", async ({ context, page }, testInfo) => {
  await builder(context, page);
  await drop(page, [...TEN, "k1a.jpg", "zebra.jpg", "zoo.jpg", "notes.txt"].map((n) => n.replace("k1a", "kite")));
  await expect(page.getByRole("heading", { name: "Cards (12)" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("so 1 picture was left out")).toBeInViewport();
  await expect(page.getByText("1 file isn't a picture")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add several photos" })).toHaveCount(0);
  await noSideScroll(page);
  await shot(page, testInfo, "bld14-notes");
  expect(page.errors).toEqual([]);
});

test("choosing several photos asks for permission first, and flagged ones stay hidden", async ({ context, page }) => {
  await builder(context, page, { photos: false, flagged: true });
  const pick = () =>
    page.getByTestId("photos-input").setInputFiles(["cat.jpg", "dog.jpg"].map((name) => ({ name, mimeType: "image/jpeg", buffer: Buffer.from(PHOTO, "base64") })));
  await pick();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("heading", { name: "Cards (0)" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await pick();
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Cards (2)" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("2 photos are hidden until our safety team has looked at them.")).toBeVisible();
  expect(page.errors).toEqual([]);
});
