import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, settled, shot } from "./helpers.js";

// BLD-12: remix a built-in unit into the family's own copy; the original is unchanged.
test.describe.configure({ timeout: 120_000 });

test("remix Where animals live: add camel, take out cow; the copy is in the library and the unit is unchanged", async ({ page }, testInfo) => {
  await demo(page);
  await page.goto("/family/create");
  await passGate(page);
  await page.getByRole("link", { name: /Remix a built-in unit/ }).click();
  await expect(page).toHaveURL(/\/family\/create\/remix$/);
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "bld12-picker");
  await page.getByRole("link", { name: "Remix Where animals live" }).click();

  await expect(page.getByTestId("remix-note")).toContainText("This is your copy of Where animals live.");
  await expect(page.getByLabel("Lesson name")).toHaveValue("Where animals live (my copy)");
  await expect(page.getByRole("button", { name: "Remove cow" })).toBeVisible();
  await page.getByRole("button", { name: "Remove cow" }).click();
  await expect(page.getByRole("button", { name: "Remove cow" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add a card" }).click();
  await page.getByRole("button", { name: "Picture", exact: true }).click();
  await page.getByLabel("Search pictures").fill("camel");
  await page.getByRole("button", { name: "camel", exact: true }).click();
  await page.getByLabel("Name on the card").fill("camel");
  await page.getByRole("button", { name: "Save card" }).click();
  await expect(page.getByRole("button", { name: "Remove camel" })).toBeVisible();
  await settled(page);
  await noSideScroll(page);
  await shot(page, testInfo, "bld12-editor");

  await page.getByRole("button", { name: "Next: choose a game" }).click();
  await page.getByRole("button", { name: "Zawadi" }).click();
  await page.getByRole("button", { name: "Publish to Zawadi" }).click();
  await expect(page.getByRole("heading", { name: "“Where animals live (my copy)” is ready" })).toBeVisible();
  await page.getByRole("link", { name: "Done" }).click();
  await expect(page.getByRole("link", { name: /Where animals live \(my copy\)/ })).toContainText("For Zawadi");

  // The copy has camel and no cow; the built-in unit still has cow and no camel.
  const lessons = await page.evaluate(() => JSON.parse(localStorage.getItem("trailbuddies-family-v3")).state.lessons);
  const copy = lessons.find((l) => l.title === "Where animals live (my copy)");
  const words = copy.cards.map((c) => c.label);
  expect(words).toContain("camel");
  expect(words).not.toContain("cow");
  expect(words).toContain("dog");
  await page.goto("/family/create/remix");
  await expect(page.locator('[data-remix-trail="animals"]')).toContainText("9 words");
});
