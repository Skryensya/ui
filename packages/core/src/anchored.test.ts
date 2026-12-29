import { describe, expect, it } from "vitest";
import { anchorPlacements, anchorPlacementToZag, anchoredPositioning, anchorSide, isAnchorPlacement } from "./anchored.js";

describe("anchored", () => {
  it("maps every logical placement to a physical one", () => {
    for (const placement of anchorPlacements) expect(anchorPlacementToZag[placement]).toBeTruthy();
  });

  it("swaps the inline sides in RTL, and only those", () => {
    expect(anchorPlacements.map((placement) => anchorSide(placement, "ltr"))).toEqual(["top", "bottom", "left", "right"]);
    expect(anchorPlacements.map((placement) => anchorSide(placement, "rtl"))).toEqual(["top", "bottom", "right", "left"]);
  });

  it("recognises only the four placements", () => {
    expect(isAnchorPlacement("block-end")).toBe(true);
    expect(isAnchorPlacement("top")).toBe(false);
  });

  it("re-measures every frame, scrolling with the document", () => {
    expect(anchoredPositioning.strategy).toBe("absolute");
    expect(anchoredPositioning.listeners.animationFrame).toBe(true);
  });
});
