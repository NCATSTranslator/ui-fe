import { describe, expect, it } from "vitest";
import { groupCuries } from "./curieGroups";

const entry = (curie: string, url: string | null = null) => ({ curie, url });

describe("groupCuries", () => {
  it("groups identifiers by prefix in arrival order", () => {
    const groups = groupCuries([entry("CHEBI:7959"), entry("DRUGCENTRAL:2081"), entry("CHEBI:469179")]);
    expect(groups.map(g => g.prefix)).toEqual(["CHEBI", "DRUGCENTRAL"]);
    expect(groups[0].entries.map(e => e.localId)).toEqual(["7959", "469179"]);
  });

  it("labels known prefixes with their display name", () => {
    const groups = groupCuries([entry("KEGG.COMPOUND:C07418"), entry("DRUGCENTRAL:2081"), entry("NCBIGene:1017")]);
    expect(groups.map(g => g.label)).toEqual(["KEGG Compound", "DrugCentral", "NCBI Gene"]);
  });

  it("falls back to the raw prefix when it has no display name", () => {
    expect(groupCuries([entry("NEWDB:1")])[0].label).toBe("NEWDB");
  });

  it("keeps each identifier's url", () => {
    const [group] = groupCuries([entry("CHEBI:1", "https://example.org/1"), entry("CHEBI:2")]);
    expect(group.entries.map(e => e.url)).toEqual(["https://example.org/1", null]);
  });

  it("splits on the first colon only", () => {
    const [group] = groupCuries([entry("MGI:MGI:123")]);
    expect(group.prefix).toBe("MGI");
    expect(group.entries[0].localId).toBe("MGI:123");
  });

  it("collects identifiers without a prefix under Other", () => {
    const [group] = groupCuries([entry("12345"), entry("ABC:")]);
    expect(group.label).toBe("Other");
    expect(group.entries.map(e => e.localId)).toEqual(["12345", "ABC:"]);
  });

  it("drops repeated and unusable identifiers", () => {
    const groups = groupCuries([
      entry("CHEBI:1"), entry("CHEBI:1"), entry("  "),
      { curie: undefined as unknown as string, url: null },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].entries).toHaveLength(1);
  });

  it("merges prefixes that name the same authority", () => {
    const groups = groupCuries([entry("RXCUI:1"), entry("CHEBI:9"), entry("RXNORM:2")]);
    expect(groups.map(g => g.label)).toEqual(["RxNorm", "CHEBI"]);
    expect(groups[0].prefix).toBe("RXCUI");
    expect(groups[0].entries.map(e => e.localId)).toEqual(["1", "2"]);
  });

  it("lists an identifier once when two prefixes of one authority repeat it, keeping a url", () => {
    const [group] = groupCuries([entry("RXCUI:1"), entry("RXNORM:1", "https://example.org/1")]);
    expect(group.entries).toHaveLength(1);
    expect(group.entries[0]).toMatchObject({ curie: "RXCUI:1", url: "https://example.org/1" });
  });

  it("keeps unprefixed identifiers apart from a prefix spelled like their label", () => {
    const groups = groupCuries([entry("12345"), entry("Other:1")]);
    expect(groups.map(g => g.prefix)).toEqual(["", "Other"]);
  });

  it("returns no groups for an empty list", () => {
    expect(groupCuries([])).toEqual([]);
  });
});
