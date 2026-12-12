import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { demo, passGate } from "./helpers.js";

// A cut-out picture (PNG with a see-through background) keeps its transparency when it's
// cropped and re-encoded on the device, instead of turning black (JPEG has no transparency).
const CUTOUT = readFileSync(new URL("./fixtures/cutout.png", import.meta.url));
const PHOTO = readFileSync(new URL("./fixtures/dog-with-gps.jpg", import.meta.url));

/** The type and corner transparency of the card's picture, read back in the page. */
const cardPicture = (page) =>
  page.evaluate(async () => {
    // Grown-ups' photos are drawn as a background image (MediaImage).
    const url = [...document.querySelectorAll("span")]
      .map((el) => getComputedStyle(el).backgroundImage.match(/url\("(blob:[^"]+)"\)/)?.[1])
      .find(Boolean);
    if (!url) return null;
    const blob = await (await fetch(url)).blob();
    const bmp = await createImageBitmap(blob);
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext("2d");
    g.drawImage(bmp, 0, 0);
    return { type: blob.type, cornerAlpha: g.getImageData(2, 2, 1, 1).data[3], centreAlpha: g.getImageData(bmp.width / 2, bmp.height / 2, 1, 1).data[3] };
  });

test.describe.configure({ timeout: 90_000 });

test("a cut-out picture keeps its see-through background; a photo stays a JPEG", async ({ page }) => {
  await demo(page);
  await page.goto("/family/create/lesson");
  await passGate(page);
  await page.getByLabel("Lesson name").fill("Shapes");
  await page.getByRole("button", { name: "Add a card" }).click();
  await page.getByTestId("photo-input").setInputFiles({ name: "sun.png", mimeType: "image/png", buffer: CUTOUT });
  // The on-device image check runs first; it can take a while on a slow machine.
  await expect.poll(() => cardPicture(page), { timeout: 30_000 }).toMatchObject({ cornerAlpha: 0, centreAlpha: 255 });
  expect(["image/webp", "image/png"]).toContain((await cardPicture(page)).type);

  // An ordinary photo has nothing to see through, so it stays a small JPEG.
  await page.getByTestId("photo-input").setInputFiles({ name: "dog.jpg", mimeType: "image/jpeg", buffer: PHOTO });
  await expect.poll(async () => (await cardPicture(page))?.type, { timeout: 30_000 }).toBe("image/jpeg");
});
