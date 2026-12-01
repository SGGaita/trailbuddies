import { test, expect } from "@playwright/test";
import { demo, shot, noSideScroll, watchErrors } from "./helpers.js";

test.describe.configure({ timeout: 60_000 });

// Painted place art: on the world map, and as the trail header with tappable spots and a faint backdrop.
const PLACES = [
  {
    id: "numbers",
    file: "number-mountain",
    spots: ["Number one", "Number two", "Number three"],
  },
  {
    id: "language",
    file: "letter-forest",
    spots: ["Letter A", "Letter B", "Letter C", "Small letter a", "Small letter b"],
  },
  { id: "animals", file: "animal-safari", spots: ["Elephant", "Giraffe", "Zebra", "Sun"] },
  {
    id: "colours",
    file: "colour-garden",
    spots: ["Red", "Yellow", "Blue", "Green", "Purple", "Orange", "Rainbow"],
  },
  { id: "shapes", file: "shape-town", spots: ["Triangle", "Circle", "Square", "Rectangle", "Star"] },
];
// Family & Class Island has art on the map only (it has no trail).
const MAP_ONLY = ["family-island"];
const NEW_TRAILS = [
  // CNT-05: Time and Space now start with a Seedling unit.
  { id: "time", file: "time-tower", unit: "day-and-night" },
  { id: "space", file: "space-station", unit: "look-at-the-sky" },
  { id: "feelings", file: "feelings-trail", unit: "meet-the-feelings" },
  { id: "weather", file: "weather-valley", unit: "watch-the-weather" },
];

test("place art on the map", async ({ page }) => {
  watchErrors(page);
  await demo(page);
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);
  for (const file of [...PLACES, ...NEW_TRAILS].map((p) => p.file).concat(MAP_ONLY)) {
    const art = page.locator(`img[src="/art/${file}-sm.webp"]`).filter({ visible: true });
    await expect(art).toHaveCount(1);
    await art.scrollIntoViewIfNeeded();
    await expect.poll(() => art.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  }
  await noSideScroll(page);
  expect(page.errors, "console errors").toEqual([]);
});

test("the valley scrolls continuously beneath the pinned buddy", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await demo(page);
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/);

  const valley = page.locator('main img[src="/art/world-valley-continuous.webp"]');
  await expect(valley).toHaveCount(1);
  await valley.evaluate((image) => image.decode());
  const buddy = page.getByTestId("map-buddy");
  const bottom = () => buddy.evaluate((dock) => dock.getBoundingClientRect().bottom);
  const initialBottom = await bottom();
  const more = page.getByRole("link", { name: /More trails/ });

  if (testInfo.project.name === "phone") {
    await page.getByRole("link", { name: /Weather Valley/ }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    const navigationTop = await page.getByRole("navigation", { name: "Main" }).evaluate((nav) => nav.getBoundingClientRect().top);
    expect(await bottom()).toBeLessThanOrEqual(navigationTop);
  } else {
    await more.scrollIntoViewIfNeeded();
    const start = await page.evaluate(() => {
      window.mapScrollPositions = [];
      window.addEventListener("scroll", () => window.mapScrollPositions.push(scrollY), { passive: true });
      return scrollY;
    });
    await more.click();
    await expect(page).toHaveURL(/#more-trails$/);
    const section = page.locator("#more-trails");
    await expect(section).toBeFocused();
    await expect.poll(() => section.evaluate((element) => Math.abs(element.getBoundingClientRect().top - 70))).toBeLessThan(6);
    const movedThroughIntermediatePositions = await page.evaluate((initial) => {
      return window.mapScrollPositions.some((position) => position > initial + 10 && position < scrollY - 10);
    }, start);
    expect(movedThroughIntermediatePositions).toBe(true);
  }

  expect(await bottom()).toBeCloseTo(initialBottom, 0);
  await expect(buddy.getByRole("button", { name: "Hear it" })).toBeInViewport();
  await noSideScroll(page);
  if (testInfo.project.name !== "phone") {
    await page.evaluate(() => window.scrollTo({ top: scrollY / 2, behavior: "instant" }));
  }
  await shot(page, testInfo, "continuous-valley");
});

test("the valley supports direct scrolling and keeps map navigation in view", async ({ page }, testInfo) => {
  await demo(page);
  await page.getByRole("button", { name: /Zawadi/ }).click();
  await expect(page).toHaveURL(/\/play\/map$/, { timeout: 15_000 });
  await expect(page.getByTestId("map-buddy")).toBeVisible();
  const scrollPosition = () => page.evaluate(() => window.scrollY);
  const more = page.getByRole("link", { name: /More trails/ });
  const sidebar = page.getByRole("navigation", { name: "More", exact: true });
  const sidebarTop = () => sidebar.evaluate((element) => element.getBoundingClientRect().top);
  const wide = testInfo.project.name !== "phone";
  const originalTop = wide ? await sidebarTop() : 0;
  if (wide) await expect(more).toBeInViewport();

  if (testInfo.project.name === "desktop") {
    await page.mouse.move(640, 390);
    await page.mouse.wheel(0, 180);
    await expect.poll(scrollPosition).toBeGreaterThan(120);

    const landmark = page.getByRole("link", { name: /Numbers Mountain/ }).filter({ visible: true });
    const { x, y, width, height } = await landmark.boundingBox();
    const beforeDrag = await scrollPosition();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, y + height / 2 - 150, { steps: 8 });
    await page.mouse.up();
    await expect.poll(scrollPosition).toBeGreaterThan(beforeDrag + 120);
    await expect(page).toHaveURL(/\/play\/map$/);
    await expect(more).toBeInViewport();
  } else {
    const touch = await page.context().newCDPSession(page);
    const x = Math.round(page.viewportSize().width / 2);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: 575 }] });
    for (const y of [530, 480, 430, 380]) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
    await expect.poll(scrollPosition).toBeGreaterThan(100);
  }

  if (wide) {
    await expect(sidebar.getByRole("link", { name: "Games" })).toBeInViewport();
    expect(Math.abs(await sidebarTop() - originalTop)).toBeLessThan(5);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(more).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Wishes" })).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(more).toBeInViewport();
  }
  await noSideScroll(page);
});

for (const trail of NEW_TRAILS)
  test(`${trail.file} opens its first lesson from the map`, async ({ page }, testInfo) => {
    watchErrors(page);
    await page.clock.setFixedTime(new Date("2026-11-19T12:00:00Z"));
    await demo(page);
    await page.getByRole("button", { name: /Zawadi/ }).click();
    await expect(page).toHaveURL(/\/play\/map$/);

    const destination = page.locator(`a[href="/play/trail/${trail.id}"]`).filter({ visible: true });
    if (trail.id === "time" && testInfo.project.name !== "phone") {
      await page.getByRole("link", { name: /More trails/ }).click();
      await expect(page).toHaveURL(/#more-trails$/);
      await shot(page, testInfo, "new-trails-map");
    }
    await destination.scrollIntoViewIfNeeded();
    await destination.click();
    await expect(page).toHaveURL(/\/play\/map(?:#more-trails)?$/); // The first tap names the place for Sprouts.
    await destination.click();
    await expect(page).toHaveURL(`/play/trail/${trail.id}`, { timeout: 15_000 });
    await page.getByRole("button", { name: "Lesson 1", exact: true }).click();
    await page.getByRole("button", { name: "Let's go!" }).click();
    await expect(page).toHaveURL(`/play/lesson/${trail.unit}/1`, { timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Let's play!" })).toBeVisible();
    await noSideScroll(page);
    expect(page.errors, "console errors").toEqual([]);
  });

for (const p of PLACES)
  test(`${p.file} trail header`, async ({ page }, testInfo) => {
    watchErrors(page);
    await demo(page);
    await page.getByRole("button", { name: /Zawadi/ }).click();
    await expect(page).toHaveURL(/\/play\/map$/);
    await page.goto(`/play/trail/${p.id}`);
    for (const name of p.spots) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
    const first = page.getByRole("button", { name: p.spots[0], exact: true });
    await first.scrollIntoViewIfNeeded();
    await first.click();
    expect((await first.boundingBox()).width).toBeGreaterThanOrEqual(48); // touch target
    await page.evaluate(() => window.scrollTo(0, 0));
    await noSideScroll(page);
    await shot(page, testInfo, `${p.file}-trail`);
    expect(page.errors, "console errors").toEqual([]);
  });
