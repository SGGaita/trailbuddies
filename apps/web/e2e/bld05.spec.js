import { expect, test } from "@playwright/test";
import { demo, noSideScroll, passGate, shot, watchErrors } from "./helpers.js";

// BLD-05 More templates: a typed spelling list, a quiz with the grown-up's own questions, putting
// cards in order, and counting. Each is made in the builder and played through in the preview.

test.describe.configure({ timeout: 150_000 });
test.beforeEach(async ({ page }) => {
  watchErrors(page, [/Failed to load resource/]);
  await page.addInitScript(() => localStorage.setItem("tb_e2e", "1"));
  await demo(page);
  await page.goto("/family/create/lesson");
  await passGate(page);
});
test.afterEach(async ({ page }) => {
  expect(page.errors, "console errors").toEqual([]);
});

async function card(page, picture, name, number) {
  await page.getByRole("button", { name: "Add a card" }).click();
  await page.getByRole("button", { name: "Picture", exact: true }).click();
  await page.getByLabel("Search pictures").fill(picture);
  await page.getByRole("button", { name: picture, exact: true }).first().click();
  await page.getByLabel("Name on the card").fill(name);
  if (number) await page.getByLabel("How many? (optional)").fill(String(number));
  await page.getByRole("button", { name: "Save card" }).click();
}
const next = (page) => page.getByRole("button", { name: "Next: choose a game" }).click();
const template = (page, name) => page.getByRole("radio", { name: new RegExp(`^${name}`) });
const preview = async (page) => {
  await page.getByRole("button", { name: "Preview as a child" }).click();
  await expect(page.getByText("Preview: nothing is saved")).toBeVisible();
};
const over = (page) => page.getByRole("heading", { level: 1, name: /Lesson done!/ });

/** Play every step; `seen` collects what kinds there were. `each` runs once per kind. */
async function play(page, each = async () => {}) {
  const seen = new Set();
  const first = async (kind) => {
    if (!seen.has(kind)) await each(kind);
    seen.add(kind);
  };
  for (let i = 0; i < 160; i++) {
    if (await over(page).isVisible()) return seen;
    const go = page.getByRole("button", { name: "Let's play!" });
    if (await go.isVisible()) {
      await first("intro");
      await go.click();
    } else if (await page.locator("[data-word]").isVisible()) {
      const word = await page.locator("[data-word]").getAttribute("data-word");
      const slots = page.getByRole("button", { name: /^Letter \d+: empty$/ });
      if (await slots.count()) {
        await first("build");
        for (const ch of word.toLowerCase()) await page.locator(`[data-letter="${ch}"]`).first().click({ timeout: 4000 });
      }
    } else if (await page.locator("[data-order]").first().isVisible()) {
      await first("order");
      const n = await page.locator("[data-order]").count();
      for (let k = 0; k < n; k++) await page.locator(`[data-order="${k}"]`).click();
    } else if (await page.locator('[data-answer="yes"]').isVisible()) {
      // Looked up in one go: the step can change between two separate checks.
      const kind = await page.evaluate(() => {
        const el = document.querySelector('[data-answer="yes"]');
        return el && (el.closest("[data-blend]") ? "blend" : "choice");
      });
      if (!kind) continue;
      await first(kind);
      await page.locator('[data-answer="yes"]').click({ timeout: 4000 }).catch(() => {});
    }
    await page.waitForTimeout(350);
  }
  throw new Error("lesson did not finish");
}

test("scenario 1: ten typed spelling words become word-building and blending", async ({ page }, testInfo) => {
  await page.getByLabel("Lesson name").fill("Spellings, week 1");
  await page.getByRole("button", { name: "Type a list of words" }).click();
  await page.getByLabel("One word on each line").fill("cat\nship\nfrog\ntree\nmilk\njump\nsun\nnest\nhand\nng'ombe");
  await expect(page.getByText("Not for spelling games")).toContainText("ng'ombe");
  await shot(page, testInfo, "bld05-words");
  await page.getByLabel("One word on each line").fill("cat\nship\nfrog\ntree\nmilk\njump\nsun\nnest\nhand\nduck");
  await page.getByRole("button", { name: "Add 10 cards" }).click();
  await expect(page.getByRole("heading", { name: "Cards (10)" })).toBeVisible();
  await noSideScroll(page);
  await shot(page, testInfo, "bld05-cards");
  await next(page);
  await expect(template(page, "Spelling list")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("heading", { name: "How should it be played?" })).toBeInViewport();
  await noSideScroll(page);
  await shot(page, testInfo, "bld05-templates");
  await preview(page);
  const seen = await play(page, async (kind) => {
    await noSideScroll(page);
    await shot(page, testInfo, `bld05-${kind}`);
  });
  expect([...seen].sort()).toEqual(["blend", "build"]);
});

test("scenario 2: a quiz asks my questions in my order, with picture answers", async ({ page }, testInfo) => {
  await card(page, "dog", "Simba");
  await card(page, "fish", "Nemo");
  await card(page, "cat", "Tom");
  await next(page);
  await template(page, "Quiz").click();
  await expect(page.getByText("Write at least 1 question")).toBeVisible();
  for (const [i, q, right] of [[1, "Who barks?", "Simba"], [2, "Who swims?", "Nemo"]]) {
    await page.getByRole("button", { name: "Add a question" }).click();
    const box = page.locator(`[data-question="${i}"]`);
    await box.getByLabel(`Question ${i}`, { exact: true }).fill(q);
    await expect(page.getByRole("button", { name: "Preview as a child" })).toBeDisabled();
    for (const a of ["Simba", "Nemo", "Tom"]) await box.getByRole("button", { name: a, exact: true }).click();
    await box.getByRole("radio", { name: right }).click();
  }
  await noSideScroll(page);
  await page.locator('[data-question="1"]').scrollIntoViewIfNeeded();
  await shot(page, testInfo, "bld05-quiz-maker");
  await preview(page);
  await expect(page.getByText("Who barks?")).toBeVisible();
  await expect(page.locator("[data-answer]")).toHaveCount(3);
  await shot(page, testInfo, "bld05-quiz");
  await page.getByRole("button", { name: "Simba", exact: true }).click();
  await expect(page.getByText("Who swims?")).toBeVisible();
  await page.getByRole("button", { name: "Nemo", exact: true }).click();
  await expect(over(page)).toBeVisible();
});

test("cards can be moved, put in order and counted", async ({ page }, testInfo) => {
  await card(page, "sun", "Wake up", 2);
  await card(page, "bread", "Eat", 4);
  await card(page, "book", "Read", 3);
  await page.getByRole("button", { name: "Move Read up" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: /Wake up|Eat|Read/ })).toContainText(["Wake up", "Read", "Eat"]);
  await next(page);
  await template(page, "Put in order").click();
  await preview(page);
  let seen = await play(page, async (kind) => {
    if (kind !== "order") return;
    await noSideScroll(page);
    await shot(page, testInfo, "bld05-order");
  });
  expect([...seen].sort()).toEqual(["intro", "order"]);

  await page.goto("/family/create");
  await passGate(page);
  await page.getByRole("link", { name: /My lesson/ }).first().click();
  await next(page);
  await template(page, "Count").click();
  await preview(page);
  seen = await play(page, () => shot(page, testInfo, "bld05-count"));
  expect([...seen]).toEqual(["choice"]);
});
