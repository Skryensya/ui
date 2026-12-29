import { lightboxEvents } from "@skryensya/core/lightbox-controller";
import { afterEach, describe, expect, it } from "vitest";
import { initComponents } from "../runtime/registry.js";
import { destroyMount } from "../runtime/svelte-hydrate.js";
import { mountGallery } from "./gallery.js";

/* The link itself is core's (`gallery-lightbox.test.ts`). These pin when the script loads at all, and that it lets go. */
const gallery = (linked: boolean) => `<div class="sk-gallery">
  <div class="sk-gallery__views">${["desk", "shade"]
    .map((name) => `<div class="sk-gallery__view">${linked ? `<a href="/${name}.webp" data-sk-lightbox-open="viewer">${name}</a>` : name}</div>`)
    .join("")}</div>
  <div role="radiogroup" aria-label="Photos">${["desk", "shade"]
    .map((name, i) => `<input class="sk-gallery__thumb-input" type="radio" name="lamp" value="${name}" ${i === 0 ? "checked" : ""}>`)
    .join("")}</div>
</div>`;

const root = () => document.querySelector<HTMLElement>(".sk-gallery")!;
const chosen = () => document.querySelector<HTMLInputElement>("input:checked")!.value;
const step = (index: number) =>
  document.getElementById("viewer")!.dispatchEvent(new CustomEvent(lightboxEvents.indexChange, { detail: { index } }));

afterEach(() => {
  if (root()) destroyMount(root());
  document.body.innerHTML = "";
});

describe("Gallery Vanilla contracts", () => {
  it("is left alone by the auto-loader when no photo opens a Lightbox: choosing is native", async () => {
    document.body.innerHTML = gallery(false);
    expect(await initComponents(document)).toBe(0);
    expect(root().hasAttribute("data-sk-ready")).toBe(false);
  });

  it("moves its choice with the Lightbox its photos open", () => {
    document.body.innerHTML = `${gallery(true)}<dialog id="viewer"></dialog>`;
    expect(mountGallery(document)).toBe(1);
    expect(mountGallery(document)).toBe(0);
    step(1);
    expect(chosen()).toBe("shade");
  });

  it("stops following the Lightbox after destroy", () => {
    document.body.innerHTML = `${gallery(true)}<dialog id="viewer"></dialog>`;
    mountGallery(document);
    destroyMount(root());
    step(1);
    expect(chosen()).toBe("desk");
  });
});
