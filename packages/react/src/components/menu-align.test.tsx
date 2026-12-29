import { render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Menu } from "./menu.js";

const items = [{ value: "copy", label: "Copy" }];

/* What the popper RESOLVED, not what was asked: jsdom has no layout, so nothing overflows and nothing flips. */
describe("Menu align", () => {
  it.each([
    [undefined, "bottom-start"],
    ["start", "bottom-start"],
    ["end", "bottom-end"],
  ] as const)("align=%s places the popup at %s", async (align, placement) => {
    const { container } = render(<Menu align={align} defaultOpen items={items} label="Actions" trigger="Actions" />);
    await waitFor(() =>
      expect(document.querySelector(".sk-menu__content")!.getAttribute("data-placement")).toBe(placement),
    );
    expect(container.querySelector(".sk-menu")!.getAttribute("data-align")).toBe(align ?? null);
  });
});
