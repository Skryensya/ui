import { fireEvent, waitFor } from "@testing-library/dom";
import { afterEach, describe, expect, it } from "vitest";
import { mountMenu } from "./menu.js";

/* A right-to-left REGION of a left-to-right page, so reading `<html dir>` would not pass. */
function markup(dir: "ltr" | "rtl") {
  document.body.innerHTML = `<div dir="${dir}"><div class="sk-menu" data-sk-menu data-open aria-label="File">
    <button data-sk-menu-trigger type="button">File</button>
    <div data-sk-menu-positioner><div data-sk-menu-content>
      <div class="sk-menu" data-sk-menu aria-label="Export">
        <button class="sk-menu__item" data-sk-menu-trigger type="button">Export</button>
        <div data-sk-menu-positioner data-sk-submenu><div data-sk-menu-content>
          <div class="sk-menu__item" data-sk-menu-item data-value="pdf"><span class="sk-menu__item-label">PDF</span></div>
        </div></div>
      </div>
    </div></div>
  </div></div>`;
  mountMenu(document);
  const roots = document.querySelectorAll<HTMLElement>("[data-sk-menu]");
  return {
    trigger: roots[1]!.querySelector<HTMLElement>("[data-sk-menu-trigger]")!,
    content: roots[1]!.querySelector<HTMLElement>("[data-sk-menu-content]")!,
  };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Menu Vanilla in RTL", () => {
  it.each([
    ["ltr", "ArrowRight", "ArrowLeft"],
    ["rtl", "ArrowLeft", "ArrowRight"],
  ] as const)("%s: %s opens the submenu and %s does not", async (dir, opens, ignored) => {
    const { trigger, content } = markup(dir);
    fireEvent.keyDown(trigger, { key: ignored });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(content.getAttribute("data-state")).not.toBe("open");
    fireEvent.keyDown(trigger, { key: opens });
    await waitFor(() => expect(content.getAttribute("data-state")).toBe("open"));
  });
});
