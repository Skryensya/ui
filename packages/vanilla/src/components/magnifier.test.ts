import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * The lens needs a GPU or a 2D canvas and a laid-out picture, and jsdom has none of the three: `magnifier.spec.ts` in
 * `ai-gates` proves the drawing in a real browser. This adapter's own job is reading the authored options, so the view is
 * replaced and what it is handed is the assertion.
 */
const view = vi.hoisted(() => ({ create: vi.fn(), destroy: vi.fn() }));
vi.mock("@skryensya/core/magnifier-view", () => ({
  createMagnifierView: view.create.mockImplementation(() => ({ destroy: view.destroy })),
}));

import { MAGNIFIER_DEFAULT_ZOOM } from "@skryensya/core/magnifier";
import { destroyMount } from "../runtime/svelte-hydrate.js";
import { mountMagnifier } from "./magnifier.js";

function build(attrs = "", lens = '<canvas class="sk-magnifier__lens" aria-hidden="true"></canvas>') {
  document.body.innerHTML = `<div class="sk-magnifier" data-sk-magnifier ${attrs}><img alt="Map" src="/map.webp">${lens}</div>`;
  return document.querySelector<HTMLElement>("[data-sk-magnifier]")!;
}
const options = () => view.create.mock.calls.at(-1)![2];

afterEach(() => {
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("Magnifier Vanilla contracts", () => {
  it("hands the view its root and its own lens, once", () => {
    const root = build();
    expect(mountMagnifier(document)).toBe(1);
    expect(mountMagnifier(document)).toBe(0);
    expect(view.create).toHaveBeenCalledTimes(1);
    expect(view.create.mock.calls[0]![0]).toBe(root);
    expect(view.create.mock.calls[0]![1]).toBe(root.querySelector("canvas"));
  });

  it("falls back to the defaults when nothing is authored, or the zoom is unreadable", () => {
    build('data-zoom="big"');
    mountMagnifier(document);
    expect(options()).toEqual({ zoom: MAGNIFIER_DEFAULT_ZOOM, dispersion: 1, filter: [1, 1, 1] });
  });

  it("reads the zoom, the dispersion and the filter off the root", () => {
    build('data-zoom="3.5" data-dispersion="strong" data-filter="red"');
    mountMagnifier(document);
    expect(options()).toMatchObject({ zoom: 3.5, dispersion: 5 });
    expect(options().filter).not.toEqual([1, 1, 1]);
  });

  it("does nothing without a lens to draw into", () => {
    build("", "");
    expect(() => mountMagnifier(document)).not.toThrow();
    expect(view.create).not.toHaveBeenCalled();
  });

  it("destroys the view with the mount", () => {
    const root = build();
    mountMagnifier(document);
    destroyMount(root);
    expect(view.destroy).toHaveBeenCalledTimes(1);
  });
});
