import { carouselEvents, carouselTranslations } from "@skryensya/core/carousel";
import { fireEvent } from "@testing-library/dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initComponents } from "../runtime/registry.js";
import { destroyMount } from "../runtime/svelte-hydrate.js";
import { mountCurveCarousel } from "./curve-carousel.js";

/* The ring's geometry is core's (`curve-ring.test.ts`). Here: the chrome this file draws, and that the engine drives it. */
function build(attrs = "", slides = 3) {
  document.body.innerHTML = `<div class="sk-carousel" data-sk-carousel data-curve="convex" aria-label="Photos" ${attrs}>
    <div class="sk-carousel__track">${Array.from({ length: slides }, (_, i) => `<div class="sk-carousel__slide">${i}</div>`).join("")}</div>
  </div>`;
  return document.querySelector<HTMLElement>("[data-sk-carousel]")!;
}
const steps = (root: HTMLElement) => [...root.querySelectorAll<HTMLButtonElement>(".sk-carousel__step")];
const current = (root: HTMLElement) => steps(root).findIndex((step) => step.getAttribute("aria-current") === "true");

afterEach(() => {
  const root = document.querySelector<HTMLElement>("[data-sk-carousel]");
  if (root) destroyMount(root);
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("CurveCarousel Vanilla contracts", () => {
  it("is the one carousel the auto-loader mounts on a curved root", async () => {
    const root = build();
    expect(await initComponents(document)).toBe(1);
    expect(root.getAttribute("data-sk-carousel-ready")).toBe("true");
    expect(mountCurveCarousel(document)).toBe(0);
  });

  it("draws one named step per slide and marks where it opens", () => {
    const root = build('data-default-page="1"');
    mountCurveCarousel(document);
    expect(steps(root).map((step) => step.getAttribute("aria-label"))).toEqual([0, 1, 2].map(carouselTranslations.indicator));
    expect(current(root)).toBe(1);
    expect(root.querySelector(".sk-carousel__autoplay")).toBeNull();
  });

  it("draws no controls for a single slide", () => {
    const root = build("", 1);
    mountCurveCarousel(document);
    expect(root.querySelector(".sk-carousel__controls")).toBeNull();
  });

  it("draws the pause control autoplay owes, and pressing it says what the next press does", () => {
    const root = build("data-autoplay");
    mountCurveCarousel(document);
    const toggle = root.querySelector<HTMLButtonElement>(".sk-carousel__autoplay")!;
    expect(toggle.getAttribute("aria-label")).toBe(carouselTranslations.autoplayStop);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-label")).toBe(carouselTranslations.autoplayStart);
  });

  it("goes where a step or a goto command says, and reports it", () => {
    /* Opened on the first slide: with no default the ring starts on the MIDDLE one, and going where it already is says nothing. */
    /* Reduced motion, so a turn lands at once: jsdom's frame timestamps run behind `performance.now()`, so a timed turn ends late. */
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ matches: query.includes("reduce"), addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
    const root = build('data-default-page="0"');
    const change = vi.fn();
    root.addEventListener(carouselEvents.change, (event) => change((event as CustomEvent).detail));
    mountCurveCarousel(document);
    fireEvent.click(steps(root)[1]!);
    expect(change).toHaveBeenLastCalledWith({ index: 1, count: 3 });
    root.dispatchEvent(new CustomEvent(carouselEvents.goto, { detail: { index: 2 } }));
    expect(change).toHaveBeenLastCalledWith({ index: 2, count: 3 });
    expect(current(root)).toBe(2);
  });

  it("removes what it drew on destroy, so mounting again does not draw it twice", () => {
    const root = build("data-autoplay");
    mountCurveCarousel(document);
    destroyMount(root);
    expect(root.querySelector(".sk-carousel__controls")).toBeNull();
    expect(root.hasAttribute("data-sk-carousel-ready")).toBe(false);
    expect(mountCurveCarousel(document)).toBe(1);
    expect(root.querySelectorAll(".sk-carousel__controls")).toHaveLength(1);
  });
});
