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
  async function expectOpensWith(dir: "ltr" | "rtl", opens: string, ignored: string) {
    const { trigger, content } = markup(dir);
    fireEvent.keyDown(trigger, { key: ignored });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(content.getAttribute("data-state")).not.toBe("open");
    fireEvent.keyDown(trigger, { key: opens });
    await waitFor(() => expect(content.getAttribute("data-state")).toBe("open"));
  }

  it("opens a submenu with ArrowRight, and not ArrowLeft, in a left-to-right page", () => expectOpensWith("ltr", "ArrowRight", "ArrowLeft"));
  it("opens a submenu with ArrowLeft, and not ArrowRight, in a right-to-left region", () => expectOpensWith("rtl", "ArrowLeft", "ArrowRight"));
});
