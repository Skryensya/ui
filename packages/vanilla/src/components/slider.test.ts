import { sliderEvents } from "@skryensya/core/slider";
import { fireEvent } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { destroyMount } from "../runtime/svelte-hydrate.js";
import { mountSlider } from "./slider.js";

function markup() {
  document.body.innerHTML = `<div class="sk-slider" data-sk-slider data-value="20" data-min="0" data-max="100" aria-label="Volumen">
    <div class="sk-slider__control" data-sk-slider-control>
      <div class="sk-slider__track" data-sk-slider-track><div class="sk-slider__range" data-sk-slider-range-part></div></div>
      <div class="sk-slider__thumb" data-sk-slider-thumb><input class="sk-slider__input" data-sk-slider-input type="text" hidden /></div>
    </div>
  </div>`;
  const root = document.querySelector<HTMLElement>("[data-sk-slider]")!;
  expect(mountSlider(document)).toBe(1);
  return root;
}

const thumb = () => document.querySelector<HTMLElement>("[data-sk-slider-thumb]")!;

afterEach(() => {
  const root = document.querySelector<HTMLElement>("[data-sk-slider]");
  if (root) destroyMount(root);
  document.body.innerHTML = "";
});

describe("Slider Vanilla contracts", () => {
  it("mounts the Zag slider machine over authored markup", () => {
    const root = markup();
    expect(root.getAttribute("role")).toBe(null);
    expect(thumb().getAttribute("role")).toBe("slider");
    expect(thumb().getAttribute("aria-valuenow")).toBe("20");
    expect(root.style.getPropertyValue("--slider-range-end")).toBe("80%");
  });
});

describe("Slider Vanilla events", () => {
  it("reports the value a key moves it to, as a number", async () => {
    const root = markup();
    const change = vi.fn();
    root.addEventListener(sliderEvents.valueChange, (event) => change((event as CustomEvent).detail));
    thumb().focus();
    await vi.waitFor(() => {
      fireEvent.keyDown(thumb(), { key: "End" });
      expect(change).toHaveBeenLastCalledWith({ value: 100 });
    });
  });
});

describe("Slider in a right-to-left page", () => {
  it("follows the page's direction and writes no `dir` of its own", async () => {
    const root = markup();
    root.removeAttribute("dir");
    destroyMount(root);
    document.body.dir = "rtl";
    try {
      mountSlider(document);
      expect([root, ...root.querySelectorAll("[data-part]")].filter((part) => part.hasAttribute("dir"))).toEqual([]);
      const before = Number(thumb().getAttribute("aria-valuenow"));
      thumb().focus();
      await vi.waitFor(() => {
        fireEvent.keyDown(thumb(), { key: "ArrowLeft" });
        expect(Number(thumb().getAttribute("aria-valuenow"))).toBeGreaterThan(before);
      });
    } finally {
      document.body.removeAttribute("dir");
    }
  });
});
