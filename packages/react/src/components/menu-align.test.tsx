import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Menu } from "./menu.js";

const items = [{ value: "copy", label: "Copy" }];

/* What the popper RESOLVED, not what was asked: jsdom has no layout, so nothing overflows and nothing flips. */
describe("Menu align", () => {
  async function expectPlacement(align: "start" | "end" | undefined, placement: string) {
    const { container } = render(<Menu align={align} defaultOpen items={items} label="Actions" trigger="Actions" />);
    await waitFor(() =>
      expect(document.querySelector(".sk-menu__content")!.getAttribute("data-placement")).toBe(placement),
    );
    expect(container.querySelector(".sk-menu")!.getAttribute("data-align")).toBe(align ?? null);
  }

  it("lines the popup up with the start of the trigger when nothing says otherwise", () => expectPlacement(undefined, "bottom-start"));
  it("lines the popup up with the start of the trigger on start", () => expectPlacement("start", "bottom-start"));
  it("lines the popup up with the end of the trigger on end", () => expectPlacement("end", "bottom-end"));
});
