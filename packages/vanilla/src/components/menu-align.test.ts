import { waitFor } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { mountMenu } from "./menu.js";

afterEach(() => {
  document.body.innerHTML = "";
});

/* What the popper RESOLVED, not what was asked: jsdom has no layout, so nothing overflows and nothing flips. */
describe("Menu Vanilla align", () => {
  async function expectPlacement(attr: string, placement: string) {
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
  }

  it("lines the popup up with the start of the trigger when nothing says otherwise", () => expectPlacement("", "bottom-start"));
  it("lines the popup up with the start of the trigger on start", () => expectPlacement('data-align="start"', "bottom-start"));
  it("lines the popup up with the end of the trigger on end", () => expectPlacement('data-align="end"', "bottom-end"));
});
