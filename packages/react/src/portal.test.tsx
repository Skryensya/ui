// @vitest-environment jsdom
import { act, fireEvent, waitFor } from "@testing-library/react";
import { useId, type ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Menu } from "./components/menu.js";
import { Portal } from "./portal.js";

/* The server has no `window`, and that is what the portal branches on. */
function serverRender(tree: ReactElement): string {
  vi.stubGlobal("window", undefined);
  try {
    return renderToString(tree);
  } finally {
    vi.unstubAllGlobals();
  }
}

async function hydrate(tree: ReactElement) {
  const host = document.createElement("div");
  host.innerHTML = serverRender(tree);
  document.body.append(host);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const recoverable: unknown[] = [];
  await act(async () => {
    hydrateRoot(host, tree, { onRecoverableError: (error) => recoverable.push(error) });
  });
  const logged = errors.mock.calls.map((call) => String(call[0]));
  errors.mockRestore();
  return { host, problems: [...logged.filter((line) => /hydrat/i.test(line)), ...recoverable] };
}

afterEach(() => {
  document.body.innerHTML = "";
});

function Id() {
  return <i id={useId()} />;
}

describe("Portal", () => {
  it("gives a useId inside it the same value on the server and in the browser", async () => {
    const { problems } = await hydrate(
      <Portal>
        <Id />
      </Portal>,
    );
    expect(problems).toEqual([]);
  });

  it("lets the keyboard open a submenu of a server-rendered Menu", async () => {
    const items = [{ value: "export", label: "Export", children: [{ value: "pdf", label: "PDF" }] }];
    const { problems } = await hydrate(<Menu defaultOpen items={items} label="File" trigger="File" />);
    expect(problems).toEqual([]);
    const content = document.querySelector<HTMLElement>(".sk-menu__content")!;
    const trigger = content.querySelector<HTMLElement>("button.sk-menu__item")!;
    fireEvent.keyDown(content, { key: "ArrowDown" });
    await waitFor(() => expect(trigger.hasAttribute("data-highlighted")).toBe(true));
    fireEvent.keyDown(content, { key: "ArrowRight" });
    await waitFor(() =>
      expect(trigger.parentElement!.querySelector(".sk-menu__content")!.getAttribute("data-state")).toBe("open"),
    );
  });
});
