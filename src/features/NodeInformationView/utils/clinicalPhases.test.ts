import { describe, expect, it } from "vitest";
import { getClinicalPhase } from "./clinicalPhases";

describe("getClinicalPhase", () => {
  it("has copy for every rank the backend emits", () => {
    for (const rank of [0, 1, 2, 3, 4]) {
      const phase = getClinicalPhase(rank);
      expect(phase?.heading).toBeTruthy();
      expect(phase?.caption).toBeTruthy();
      expect(phase?.description).toBeTruthy();
    }
  });

  it("names pre-clinical development for rank 0", () => {
    expect(getClinicalPhase(0)?.heading).toBe("Pre-Clinical Development");
  });

  it("names the phase for a clinical rank", () => {
    expect(getClinicalPhase(1)).toMatchObject({ heading: "Clinical Development Phase 1", caption: "Safety & Dosage" });
  });

  it("returns null for a rank without copy", () => {
    expect(getClinicalPhase(5)).toBeNull();
    expect(getClinicalPhase(-1)).toBeNull();
    expect(getClinicalPhase(1.5)).toBeNull();
  });

  it("returns null for a value that is not a number", () => {
    expect(getClinicalPhase("1")).toBeNull();
    expect(getClinicalPhase(null)).toBeNull();
    expect(getClinicalPhase(undefined)).toBeNull();
  });
});
