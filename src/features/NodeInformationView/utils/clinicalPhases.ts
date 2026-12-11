/** The copy shown for a chemical's furthest clinical development phase. */
export interface ClinicalPhase {
  heading: string;
  caption: string;
  description: string;
}

/**
 * Copy per phase rank the backend emits. The backend folds the combined phases into the later
 * one (1/2 into 2, 2/3 into 3), so the combined phases have no entry of their own here.
 */
const _CLINICAL_PHASES: Record<number, ClinicalPhase> = {
  0: {
    heading: "Pre-Clinical Development",
    caption: "Discovery & Research",
    description: "Researched and tested through early drug discovery and laboratory studies, including cell or "
      + "animal testing, to assess potential benefits, safety risks, and suitability for human clinical trials.",
  },
  1: {
    heading: "Clinical Development Phase 1",
    caption: "Safety & Dosage",
    description: "Evaluated for safety in a small group of participants, with a focus on identifying potential "
      + "side effects and determining appropriate dosages and administration methods.",
  },
  2: {
    heading: "Clinical Development Phase 2",
    caption: "Efficacy & Side Effects",
    description: "Examined for efficacy in people with a specific condition, while continuing to assess safety, "
      + "potential side effects, and optimal dosing.",
  },
  3: {
    heading: "Clinical Development Phase 3",
    caption: "Efficacy & Safety",
    description: "Evaluated for safety and efficacy in larger populations, with a focus on confirming treatment "
      + "benefits and identifying less common or longer-term adverse reactions.",
  },
  4: {
    heading: "Clinical Development Phase 4",
    caption: "Long-Term Monitoring",
    description: "Monitored for long-term safety and efficacy following regulatory approval, with a focus on "
      + "identifying less common side effects and evaluating outcomes across broader patient populations.",
  },
};

/**
 * The copy for a phase rank, or null when the rank is not one the view has copy for, in which
 * case the section is left out.
 */
export const getClinicalPhase = (rank: unknown): ClinicalPhase | null => {
  if (typeof rank !== "number" || !Object.hasOwn(_CLINICAL_PHASES, rank)) return null;
  return _CLINICAL_PHASES[rank];
};
