import type { CurieEntry } from "@/features/ResultList/types/results.d";

/** One identifier within a group, shown without its prefix. */
export interface CurieGroupEntry {
  curie: string;
  /** The identifier with its prefix removed. */
  localId: string;
  url: string | null;
}

/** The identifiers a node has from one naming authority. */
export interface CurieGroup {
  /**
   * The CURIE prefix as the backend emits it; empty for identifiers that have none. When an
   * authority goes by several prefixes, this is the first one seen.
   */
  prefix: string;
  label: string;
  entries: CurieGroupEntry[];
}

/**
 * Display names for CURIE prefixes, keyed by the upper-cased prefix. A prefix missing from this
 * map is shown as-is.
 */
const _PREFIX_LABELS: Record<string, string> = {
  "ATC": "ATC",
  "CAS": "CAS",
  "CHEBI": "CHEBI",
  "CHEMBL.COMPOUND": "ChEMBL",
  "CHEMBL.TARGET": "ChEMBL Target",
  "DOID": "Disease Ontology",
  "DRUGBANK": "DrugBank",
  "DRUGCENTRAL": "DrugCentral",
  "EFO": "EFO",
  "ENSEMBL": "Ensembl",
  "GTOPDB": "Guide to Pharmacology",
  "HGNC": "HGNC",
  "HMDB": "HMDB",
  "HP": "Human Phenotype Ontology",
  "ICD10": "ICD-10",
  "ICD9": "ICD-9",
  "INCHIKEY": "InChIKey",
  "KEGG.COMPOUND": "KEGG Compound",
  "KEGG.DISEASE": "KEGG Disease",
  "KEGG.DRUG": "KEGG Drug",
  "MEDDRA": "MedDRA",
  "MEDGEN": "MedGen",
  "MESH": "MeSH",
  "MONDO": "Mondo",
  "NCBIGENE": "NCBI Gene",
  "NCIT": "NCI Thesaurus",
  "OMIM": "OMIM",
  "ORPHANET": "Orphanet",
  "PR": "Protein Ontology",
  "PUBCHEM.COMPOUND": "PubChem",
  "RXCUI": "RxNorm",
  "RXNORM": "RxNorm",
  "SNOMEDCT": "SNOMED CT",
  "TTD": "Therapeutic Targets Database",
  "TTD.DRUG": "Therapeutic Targets Database",
  "UMLS": "UMLS",
  "UNII": "UNII",
  "UNIPROTKB": "UniProt",
};

const NO_PREFIX_LABEL = "Other";

const getPrefixLabel = (prefix: string): string => {
  if (prefix === "") return NO_PREFIX_LABEL;
  return _PREFIX_LABELS[prefix.toUpperCase()] ?? prefix;
};

const splitCurie = (curie: string): { prefix: string; localId: string } => {
  const separator = curie.indexOf(":");
  if (separator <= 0 || separator === curie.length - 1) return { prefix: "", localId: curie };
  return { prefix: curie.slice(0, separator), localId: curie.slice(separator + 1) };
};

// Prefixes that share a display name are one authority, so they share a group. Identifiers
// without a prefix get a key no prefix can produce.
const getGroupKey = (prefix: string, label: string): string =>
  prefix === "" ? "" : label.toUpperCase();

/**
 * Adds an identifier to its group. An identifier the group already has under another prefix is
 * not listed twice, but lends its url when the listed one has none.
 */
const addToGroup = (group: CurieGroup, entry: CurieGroupEntry): void => {
  const existing = group.entries.find(e => e.localId === entry.localId);
  if (!existing) {
    group.entries.push(entry);
    return;
  }
  existing.url ??= entry.url;
};

/**
 * Groups a node's identifiers by naming authority. Groups and the identifiers within them keep
 * the order they arrive in; repeated and unusable identifiers are dropped.
 */
export const groupCuries = (entries: CurieEntry[]): CurieGroup[] => {
  const groups = new Map<string, CurieGroup>();
  for (const entry of entries) {
    const curie = typeof entry?.curie === "string" ? entry.curie.trim() : "";
    if (curie === "") continue;
    const { prefix, localId } = splitCurie(curie);
    const label = getPrefixLabel(prefix);
    const groupKey = getGroupKey(prefix, label);
    let group = groups.get(groupKey);
    if (!group) {
      group = { prefix, label, entries: [] };
      groups.set(groupKey, group);
    }
    addToGroup(group, { curie, localId, url: entry.url ?? null });
  }
  return [...groups.values()];
};
