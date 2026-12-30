import { PublicationObject, KnowledgeLevel, EvidenceCountsContainer, TrialObject,
  DrugLabelObject, DrugLabelRef, EdgeProvenance, ProvenanceCatalogEntry, PublicationSupport } from "@/features/Evidence/types/evidence";
import { Filter } from "@/features/ResultFiltering/types/filters";

export type ResultSet = {
  status: "error" | "running" | "success",
  data: {
    drug_labels: {[key: string]: DrugLabelObject},
    edges: {[key: string]: ResultEdge},
    errors: SummaryError[],
    meta: Meta,
    nodes: {[key: string]: ResultNode},
    paths: {[key: string]: Path},
    provenance: {[infores: string]: ProvenanceCatalogEntry},
    publications: {[key: string]: PublicationObject},
    results: Result[],
    tags: ResultSetTags,
    trials: {[key: string]: TrialObject}
  }
}

export interface Result {
  drug_name: string;
  evidenceCount?: EvidenceCountsContainer;
  id: string;
  // node ID
  object: string;
  pathCount?: number;
  // array of path IDs
  paths: string[] | Path[];
  score?: { main: number, secondary: number } | number;
  scores: Score[];
  // node ID
  subject: string;
  tags: EntityTags;
}

export type SharedItem = {
  index: number;
  name: string;
  page: number;
  type: string;
}

export interface ResultBookmark extends Result {
  description?: string;
  bookmarkID?: number | boolean;
  bookmarked?: boolean;
  hasNotes?: boolean;
}

export interface Path {
  aras: string[];
  // Array of all IDs from original and compressed paths
  compressedIDs?: string[];
  // Compressed subgraph with edges as arrays
  compressedSubgraph?: (string | string[])[] | null;
  id?: string;
  score?: number;
  // Original subgraph
  subgraph: string[];
  tags: EntityTags;
}

export type PathRank = {
  path: Path;
  rank: number;
  /** The inclusion filters this path meets, recorded even when another filter excludes the path. */
  matched: Set<Filter>;
}

export type EdgeRank = {
  edgeID: string;
  rank: number;
}

export type EdgeMetadata = {
  edge_bindings: string[],
  inverted_id: string | null,
  is_root: boolean,
}

export interface ResultEdge {
  // array of ARA names
  aras: string[];
  "is_root": boolean;
  compressed_edges?: ResultEdge[];
  id: string;
  knowledge_level: KnowledgeLevel;
  metadata: EdgeMetadata;
  // nodeID
  object: string;
  predicate: string;
  predicate_url: string;
  /** Depth of the unqualified predicate in the Biolink hierarchy; higher is more specific. */
  predicate_rank?: number | null;
  description?: string | null;
  drug_labels: DrugLabelRef[];
  provenance: EdgeProvenance[];
  publications: {[key: string]: {id: string; support: PublicationSupport | null; infores: string}[]};
  signature: string;
  source_time: string;
  // nodeID
  subject: string;
  tags: EntityTags;
  trials: string[];
}

export type Species = "Zebrafish" | "Mouse" | "Rat" | null;
export type Tdl = "Tclin" | "Tchem" | "Tbio" | "Tdark" | null;

// A source for an annotation section
export type AnnotationSource = {
  id: string;
  name?: string;
  url: string;
}

export type AnnotationSection<T> = {
  value: T;
  metadata: {
    sources: AnnotationSource[] | null;
  };
}

export type Annotation = {
  chemical: ChemicalAnnotation;
  disease: DiseaseAnnotation;
  gene: GeneAnnotation;
}

export type ChebiRole = {
  id: string;
  name: string;
}

// A node identifier and its resolved link. url is null when the backend's
// prefix catalog has no entry for the CURIE's prefix.
export type CurieEntry = {
  curie: string;
  url: string | null;
}

export type Indication = {
  name: string;
  ids: string[];
  urls: string[];
}

export type ChemicalAnnotation = {
  approval: AnnotationSection<number> | null;
  clinical_trials: AnnotationSection<string[]> | null;
  curies: AnnotationSection<CurieEntry[]> | null;
  descriptions: AnnotationSection<string[]> | null;
  indications: AnnotationSection<Indication[]> | null;
  otc_status: AnnotationSection<{code: number, label: string}> | null;
  roles: AnnotationSection<ChebiRole[]> | null;
  synonyms: AnnotationSection<{commercial: string[], generic: string[]}> | null;
}

export type DiseaseAnnotation = {
  clinical_trials: AnnotationSection<string[]> | null;
  curies: AnnotationSection<CurieEntry[]> | null;
  descriptions: AnnotationSection<string[]> | null;
  synonyms: AnnotationSection<string[]> | null;
}

export type GeneAnnotation = {
  curies: AnnotationSection<CurieEntry[]> | null;
  descriptions: AnnotationSection<string[]> | null;
  name: AnnotationSection<string> | null;
  species: AnnotationSection<Species> | null;
  tdl: AnnotationSection<Tdl[]> | null;
}

export type ResultNode = {
  annotations: Annotation;
  aras: string[];
  curies: string[];
  descriptions: string[];
  id: string;
  names: string[];
  other_names: {[key: string]: string[]};
  // link to relevant info about node
  provenance: string[];
  signature: string;
  source_time: string;
  synonyms: string[];
  tags: EntityTags;
  // array of biolink types
  types: string[];
}

export type ResultGraph = {
  nodes: {
      data: {
          id: string;
          label: string;
          type: string;
          provenance: string;
          isTargetCount: number;
          isSourceCount: number;
          isTargetEdges: never[];
          isSourceEdges: never[];
      };
  }[];
  edges: {
      data: {
          id: string;
          source: string;
          sourceLabel: string;
          target: string;
          targetLabel: string;
          label: string;
          inferred: boolean;
      };
  }[];
}

export type TagDescription = {
  name: string;
  description: string;
};

export type TagObject = {
  id: string;
  description: TagDescription;
};

export type ResultSetTags = {
  [key:string]: TagDescription
}

export type EntityTags = {
  [key:string]: TagObject
}

export type PathFilterState = {
  [pid: string]: boolean;
}

/**
 * Filter rank per path ID; lower ranks meet more of the active filter criteria. Paths not listed are unranked (0).
 * A path's rank is that of the row it is displayed in: paths that compress into one row share the row's rank.
 */
export type PathRankState = {
  [pid: string]: number;
}

export type EdgeFilterState = {
  [eid: string]: boolean;
}

export type Score = {
  clinical_evidence: number;
  confidence: number;
  main: number;
  novelty: number;
  normalized_score: number;
}

export type Meta = {
  aras: string[];
  qid: string;
  timestamp: string;
}

export type SummaryError = {
  dropped: string;
  reason: string;
  agent: string;
  count: number;
  items: Record<string, unknown>[];
}
export type ARAStatusResponse = {
  status: string;
  data: {
    aras: string[];
    status: string;
  };
}

export type HoverTarget = { id: string; type: 'node' | 'edge' } | null;

export type ScoreWeights = {
  confidenceWeight: number;
  noveltyWeight: number;
  clinicalWeight: number;
}

export interface ResultListLoadingData {
  handleResultsRefresh: () => void;
  isFetchingARAStatus: boolean | null;
  isFetchingResults: boolean | null;
  showDisclaimer: boolean;
  hasFreshResults: boolean;
  currentInterval?: number;
  status?: string;
  isError: boolean;
  setIsActive: (active: boolean) => void;
}
