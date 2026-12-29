import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Menu } from "./menu.js";

const items = [{ value: "export", label: "Export", children: [{ value: "pdf", label: "PDF" }] }];

/* A right-to-left REGION of a left-to-right page: the popup is portalled out of it, so its direction has to be handed down. */
describe("Menu in RTL", () => {
  it.each([
    ["ltr", "ArrowRight", "ArrowLeft"],
    ["rtl", "ArrowLeft", "ArrowRight"],
  ] as const)("%s: %s opens the submenu and %s does not", async (dir, opens, ignored) => {
    render(
      <div dir={dir}>
        <Menu defaultOpen items={items} label="File" trigger="File" />
      </div>,
    );
    const trigger = [...document.querySelectorAll<HTMLElement>("button.sk-menu__item")].at(-1)!;
    const content = trigger.parentElement!.querySelector<HTMLElement>(".sk-menu__content")!;
    fireEvent.keyDown(trigger, { key: ignored });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(content.getAttribute("data-state")).not.toBe("open");
    fireEvent.keyDown(trigger, { key: opens });
    await waitFor(() => expect(content.getAttribute("data-state")).toBe("open"));
  });
});
