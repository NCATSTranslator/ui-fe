import { describe, expect, it } from "vitest";
import {
  getAnnotationSectionCaption,
  getAnnotationSectionHeading,
  getNodeInformationLayout,
  showsAnnotationSources,
  getAnnotationSourceLabel,
  getBiolinkSource,
  getGeneFullName,
  OBJECT_TYPE_SECTION_KEY,
  sortAnnotationFields,
} from "./utilities";
import type { ResultNode } from "@/features/ResultList/types/results.d";

describe("getAnnotationSourceLabel", () => {
  it("uses the backend-supplied name", () => {
    expect(getAnnotationSourceLabel({ id: "chembl", name: "ChEMBL", url: "https://www.ebi.ac.uk/chembl/compound_report_card/CHEMBL25/" }))
      .toBe("Learn more on ChEMBL");
  });

  it("falls back to the hostname when the name is missing", () => {
    expect(getAnnotationSourceLabel({ id: "new_source", url: "https://www.example.org/record/1" }))
      .toBe("Learn more on example.org");
  });

  it("treats an empty name as missing", () => {
    expect(getAnnotationSourceLabel({ id: "new_source", name: "", url: "https://example.org/" }))
      .toBe("Learn more on example.org");
  });

  it("falls back to the raw url when neither the name nor the url is usable", () => {
    expect(getAnnotationSourceLabel({ id: "new_source", url: "not a url" })).toBe("not a url");
  });

  it("prefers the section's sourceLabel override over the backend name", () => {
    const overrides = { "gene.tdl": { sourceLabel: "Custom label" } };
    expect(getAnnotationSourceLabel({ id: "tdl", name: "Pharos", url: "https://opendata.ncats.nih.gov/" }, "gene.tdl", overrides))
      .toBe("Custom label");
  });

  it("ignores overrides for other sections", () => {
    const overrides = { "gene.tdl": { sourceLabel: "Custom label" } };
    expect(getAnnotationSourceLabel({ id: "chembl", name: "ChEMBL", url: "https://www.ebi.ac.uk/chembl/" }, "chemical.approval", overrides))
      .toBe("Learn more on ChEMBL");
  });

  it("uses the default label when no section key is given", () => {
    expect(getAnnotationSourceLabel({ id: "tdl", name: "Pharos", url: "https://opendata.ncats.nih.gov/" }))
      .toBe("Learn more on Pharos");
  });

  it("labels the tdl section's source with the shipped override", () => {
    expect(getAnnotationSourceLabel({ id: "tdl", name: "Pharos", url: "https://opendata.ncats.nih.gov/" }, "gene.tdl"))
      .toBe("Learn more about Target Development Levels");
  });

  it("labels the frontend-built biolink source with the shipped override", () => {
    expect(getAnnotationSourceLabel(getBiolinkSource("https://biolink.github.io/biolink-model/Gene"), OBJECT_TYPE_SECTION_KEY))
      .toBe("Learn more about the Biolink Model");
  });
});

describe("getAnnotationSectionHeading", () => {
  it("generates a heading from the backend key", () => {
    expect(getAnnotationSectionHeading("chemical.clinical_trials", "clinical_trials", {})).toBe("Clinical Trials");
  });

  it("prefers the section's heading override", () => {
    const overrides = { "gene.tdl": { heading: "Custom heading" } };
    expect(getAnnotationSectionHeading("gene.tdl", "tdl", overrides)).toBe("Custom heading");
  });

  it("falls back to the generated heading when the section override has no heading", () => {
    const overrides = { "gene.tdl": { sourceLabel: "Custom label" } };
    expect(getAnnotationSectionHeading("gene.tdl", "tdl", overrides)).toBe("Tdl");
  });

  it("labels the curies section of every node type as IDs", () => {
    expect(getAnnotationSectionHeading("chemical.curies", "curies")).toBe("IDs");
    expect(getAnnotationSectionHeading("disease.curies", "curies")).toBe("IDs");
    expect(getAnnotationSectionHeading("gene.curies", "curies")).toBe("IDs");
  });
});

describe("getAnnotationSectionCaption", () => {
  it("returns the section's caption override", () => {
    expect(getAnnotationSectionCaption("gene.tdl", { "gene.tdl": { caption: "Custom caption" } })).toBe("Custom caption");
  });

  it("returns undefined for a section without one", () => {
    expect(getAnnotationSectionCaption("chemical.synonyms")).toBeUndefined();
  });

  it("captions the clinical trials section of every node type that has one", () => {
    expect(getAnnotationSectionCaption("chemical.clinical_trials")).toBe(getAnnotationSectionCaption("disease.clinical_trials"));
    expect(getAnnotationSectionCaption("chemical.clinical_trials")).toBeTruthy();
  });
});

describe("showsAnnotationSources", () => {
  it("hides source links unless the section opts in", () => {
    expect(showsAnnotationSources("chemical.approval")).toBe(false);
    expect(showsAnnotationSources("chemical.otc_status")).toBe(false);
    expect(showsAnnotationSources("chemical.unknown")).toBe(false);
  });

  it("keeps the Target Development Level link", () => {
    expect(showsAnnotationSources("gene.tdl")).toBe(true);
  });
});

describe("getNodeInformationLayout", () => {
  const field = (key: string) => ({ key });
  const keys = (fields: { key: string }[]) => fields.map(f => f.key);

  it("splits a chemical's sections between the columns in display order", () => {
    const layout = getNodeInformationLayout([
      field("chemical.curies"), field("chemical.clinical_trials"), field("chemical.otc_status"),
      field("chemical.synonyms"), field("chemical.approval"), field("chemical.indications"), field("chemical.roles"),
    ]);
    expect(keys(layout.primary)).toEqual(["chemical.indications", "chemical.synonyms", "chemical.clinical_trials"]);
    expect(keys(layout.secondary)).toEqual(["chemical.roles", "chemical.approval", "chemical.otc_status", "chemical.curies"]);
  });

  it("keeps a gene's species and development level on the left", () => {
    const layout = getNodeInformationLayout([field("gene.curies"), field("gene.tdl"), field("gene.species")]);
    expect(keys(layout.primary)).toEqual(["gene.species", "gene.tdl"]);
    expect(keys(layout.secondary)).toEqual(["gene.curies"]);
  });

  it("puts sections it does not know on the left, after the known ones", () => {
    const layout = getNodeInformationLayout([field("chemical.new_field"), field("chemical.synonyms")]);
    expect(keys(layout.primary)).toEqual(["chemical.synonyms", "chemical.new_field"]);
    expect(layout.secondary).toEqual([]);
  });

  it("returns empty columns when there are no sections", () => {
    expect(getNodeInformationLayout([])).toEqual({ primary: [], secondary: [] });
  });
});

describe("sortAnnotationFields", () => {
  const field = (key: string) => ({ key });

  it("orders listed sections by their position in the order list", () => {
    const order = ["chemical.roles", "chemical.synonyms"];
    const sorted = sortAnnotationFields([field("chemical.synonyms"), field("chemical.roles")], order);
    expect(sorted.map(f => f.key)).toEqual(["chemical.roles", "chemical.synonyms"]);
  });

  it("places unlisted sections after listed ones, keeping their arrival order", () => {
    const order = ["chemical.roles"];
    const sorted = sortAnnotationFields(
      [field("chemical.new_b"), field("chemical.roles"), field("chemical.new_a")],
      order,
    );
    expect(sorted.map(f => f.key)).toEqual(["chemical.roles", "chemical.new_b", "chemical.new_a"]);
  });

  it("places every node type's IDs section last by default", () => {
    const sorted = sortAnnotationFields([
      field("chemical.curies"), field("chemical.clinical_trials"), field("chemical.roles"),
    ]);
    expect(sorted.map(f => f.key)).toEqual(["chemical.clinical_trials", "chemical.roles", "chemical.curies"]);
  });

  it("does not mutate the input", () => {
    const input = [field("b"), field("a")];
    sortAnnotationFields(input, ["a", "b"]);
    expect(input.map(f => f.key)).toEqual(["b", "a"]);
  });
});

describe("getGeneFullName", () => {
  const makeNode = (types: string[], name: unknown): ResultNode => ({
    types,
    annotations: { chemical: {}, disease: {}, gene: { name: name === undefined ? null : { value: name, metadata: { sources: null } } } },
  } as unknown as ResultNode);

  it("returns the capitalized full name for a gene node", () => {
    expect(getGeneFullName(makeNode(["biolink:Gene"], "peripheral myelin protein 22"))).toBe("Peripheral Myelin Protein 22");
  });

  it("returns the full name for a protein node", () => {
    expect(getGeneFullName(makeNode(["biolink:Protein"], "myelin protein zero"))).toBe("Myelin Protein Zero");
  });

  it("finds a gene category that is not the first type", () => {
    expect(getGeneFullName(makeNode(["biolink:NamedThing", "biolink:Gene"], "peripheral myelin protein 22"))).toBe("Peripheral Myelin Protein 22");
  });

  it("ignores a gene name annotation on a non-gene node", () => {
    expect(getGeneFullName(makeNode(["biolink:PhenotypicFeature"], "tinnitus"))).toBeNull();
    expect(getGeneFullName(makeNode(["biolink:Disease"], "charcot-marie-tooth disease"))).toBeNull();
  });

  it("returns null when a gene node has no usable name", () => {
    expect(getGeneFullName(makeNode(["biolink:Gene"], undefined))).toBeNull();
    expect(getGeneFullName(makeNode(["biolink:Gene"], "   "))).toBeNull();
    expect(getGeneFullName(makeNode(["biolink:Gene"], 42))).toBeNull();
  });

  it("returns null without a node", () => {
    expect(getGeneFullName(null)).toBeNull();
  });
});
