import { describe, expect, it } from "vitest";
import { revealMotion, staggerMotion } from "./landing-motion";

describe("LandingMotion scroll reveal configs", () => {
  it("settles staggered cards at y=0 without fighting CSS transform transitions", () => {
    expect(staggerMotion.from.transition).toBe("none");
    expect(staggerMotion.to.y).toBe(0);
    expect(staggerMotion.to.clearProps.split(",")).toEqual(
      expect.arrayContaining([
        "transform",
        "opacity",
        "visibility",
        "transition",
      ]),
    );
  });

  it("clears inline transform styles after revealing sections", () => {
    expect(revealMotion.to.y).toBe(0);
    expect(revealMotion.to.clearProps.split(",")).toEqual(
      expect.arrayContaining(["transform", "opacity", "visibility"]),
    );
  });
});
