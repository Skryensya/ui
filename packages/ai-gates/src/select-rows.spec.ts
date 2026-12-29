import type { Page } from "@playwright/test";
import { expect, test, waitForStage } from "./fixtures.js";

/*
 * THE ROWS `symmetry.spec.ts` CANNOT COMPARE: React windows a select's list, so its rows exist only
 * while the list is open. Each binding is opened in turn and what it offers is read back.
 *
 * Its own page per test: opening a list mutates the stage every other gate shares.
 */
const cases = ["select/enhanced", "user-select/assignees"] as const;

async function openRows(page: Page, name: string, binding: "vanilla" | "react") {
  const half = page.locator(`[data-case="${name}"] [data-binding="${binding}"]`);
  // By keyboard: the stage also draws an open drawer, which sits over some of the triggers.
  await half.locator('[data-part="trigger"]').first().press("Enter");
  const rows = half.locator('[role="option"]');
  await expect(rows.first()).toBeVisible();
  const read = await rows.evaluateAll((all) =>
    all.map((row) => ({
      class: [...row.classList].sort().join(" "),
      state: row.getAttribute("data-state"),
      disabled: row.getAttribute("aria-disabled") === "true",
      // The parts, their classes and their words, in order. Geometry is each binding's own.
      parts: [...row.querySelectorAll("[class^='sk-']")].map((part) => part.getAttribute("class")!.split(/\s+/).sort().join(" ")),
      // Word by word: the emitter's line breaks between parts are not content.
      text: ((walk) => {
        const words: string[] = [];
        while (walk.nextNode()) if (walk.currentNode.textContent!.trim()) words.push(walk.currentNode.textContent!.replace(/\s+/g, " ").trim());
        return words;
      })(document.createTreeWalker(row, NodeFilter.SHOW_TEXT)),
    })),
  );
  await page.keyboard.press("Escape");
  return read;
}

for (const name of cases) {
  test(`${name}: an open list offers the same rows in both bindings`, async ({ page }) => {
    test.setTimeout(60_000);
    await waitForStage(page);
    const vanilla = await openRows(page, name, "vanilla");
    const react = await openRows(page, name, "react");
    expect(vanilla.length).toBeGreaterThan(1);
    expect(vanilla).toEqual(react);
  });
}
