import { carouselEvents, carouselTranslations } from "@skryensya/core/carousel";
import { fireEvent } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initComponents } from "../runtime/registry.js";
import { destroyMount } from "../runtime/svelte-hydrate.js";
import { mountProgressiveCarousel } from "./progressive-carousel.js";

/* The widths are core's (`progressive-carousel.test.ts` there). Here: the two buttons this file draws, and the engine behind them. */
function build(attrs = "", slides = 3) {
  document.body.innerHTML = `<div class="sk-carousel" data-sk-carousel data-progressive aria-label="Work" ${attrs}>
    <div class="sk-carousel__track">${Array.from({ length: slides }, (_, i) => `<div class="sk-carousel__slide">${i}</div>`).join("")}</div>
  </div>`;
  return document.querySelector<HTMLElement>("[data-sk-carousel]")!;
}
const active = (root: HTMLElement) =>
  [...root.querySelectorAll(".sk-carousel__slide")].findIndex((slide) => slide.getAttribute("aria-current") === "true");
const button = (root: HTMLElement, side: "start" | "end") => root.querySelector<HTMLButtonElement>(`button[data-side="${side}"]`)!;

afterEach(() => {
  const root = document.querySelector<HTMLElement>("[data-sk-carousel]");
  if (root) destroyMount(root);
  document.body.innerHTML = "";
});

describe("ProgressiveCarousel Vanilla contracts", () => {
  it("is the one carousel the auto-loader mounts on a progressive root", async () => {
    const root = build();
    expect(await initComponents(document)).toBe(1);
    expect(root.getAttribute("data-sk-carousel-ready")).toBe("true");
    expect(mountProgressiveCarousel(document)).toBe(0);
  });

  it("draws named previous and next buttons, and none for a single slide", () => {
    const root = build();
    mountProgressiveCarousel(document);
    expect(button(root, "start").getAttribute("aria-label")).toBe(carouselTranslations.prevTrigger);
    expect(button(root, "end").getAttribute("aria-label")).toBe(carouselTranslations.nextTrigger);
    destroyMount(root);
    const single = build("", 1);
    mountProgressiveCarousel(document);
    expect(single.querySelector(".sk-carousel__controls")).toBeNull();
  });

  it("opens on the authored page, wraps past the last, and reports each change", () => {
    const root = build('data-default-page="2"');
    const change = vi.fn();
    mountProgressiveCarousel(document);
    root.addEventListener(carouselEvents.change, (event) => change((event as CustomEvent).detail));
    expect(active(root)).toBe(2);
    fireEvent.click(button(root, "end"));
    expect(active(root)).toBe(0);
    expect(change).toHaveBeenLastCalledWith({ index: 0, count: 3 });
    fireEvent.click(button(root, "start"));
    expect(active(root)).toBe(2);
  });

  it("answers a goto command", () => {
    const root = build();
    mountProgressiveCarousel(document);
    root.dispatchEvent(new CustomEvent(carouselEvents.goto, { detail: { index: 1 } }));
    expect(active(root)).toBe(1);
  });

  it("removes what it drew on destroy, so mounting again does not draw it twice", () => {
    const root = build();
    mountProgressiveCarousel(document);
    destroyMount(root);
    expect(root.querySelector(".sk-carousel__controls")).toBeNull();
    expect(root.hasAttribute("data-sk-carousel-ready")).toBe(false);
    expect(mountProgressiveCarousel(document)).toBe(1);
    expect(root.querySelectorAll(".sk-carousel__controls")).toHaveLength(1);
  });
});
