import { waitFor } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { mountMenu } from "./menu.js";

afterEach(() => {
  document.body.innerHTML = "";
});

/* What the popper RESOLVED, not what was asked: jsdom has no layout, so nothing overflows and nothing flips. */
describe("Menu Vanilla align", () => {
  it.each([
    ["", "bottom-start"],
    ['data-align="start"', "bottom-start"],
    ['data-align="end"', "bottom-end"],
  ])("[%s] places the popup at %s", async (attr, placement) => {
    document.body.innerHTML = `<div class="sk-menu" data-sk-menu data-open ${attr} aria-label="Actions">
      <button data-sk-menu-trigger type="button">Actions</button>
      <div data-sk-menu-positioner><div data-sk-menu-content>
        <div class="sk-menu__item" data-sk-menu-item data-value="copy"><span class="sk-menu__item-label">Copy</span></div>
      </div></div>
    </div>`;
    mountMenu(document);
    await waitFor(() =>
      expect(document.querySelector("[data-sk-menu-content]")!.getAttribute("data-placement")).toBe(placement),
    );
  });
});
