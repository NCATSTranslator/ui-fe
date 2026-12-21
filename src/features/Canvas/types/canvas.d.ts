import {
  ResultSetTags,
  EntityTags,
  ResultEdge,
  Annotation,
  EdgeMetadata,
} from '@/features/ResultList/types/results';
import { DrugLabelRef, EdgeProvenance, PublicationSupport } from '@/features/Evidence/types/evidence';

// ---------------------------------------------------------------------------
// Backend response types (match API contract exactly)
// ---------------------------------------------------------------------------

export type BackendUserCanvas = {
  user_id: string;
  id: number;
  label: string;
  layout: CanvasLayout;
  data: {
    tags: ResultSetTags | null;
    query_ref: string | null;
    result_ref: string | null;
  };
  time_created: string;
  time_updated: string;
  time_deleted: string | null;
};

export type BackendCanvasNode = {
  id: number;
  canvas_id: number;
  data_id: number | null;
  user_data_id: number | null;
  /** The Translator entity id (e.g. the node CURIE), or null for an entity with only user data. */
  ref: string | null;
  label: string;
  type: string;
  x: number;
  y: number;
  hidden: boolean;
  tags: EntityTags;
  time_created: string;
  time_updated: string;
  time_deleted: string | null;
};

export type BackendCanvasEdge = {
  id: number;
  canvas_id: number;
  data_id: number | null;
  user_data_id: number | null;
  subject_id: number;
  object_id: number;
  /** The Translator entity id (e.g. the node CURIE), or null for an entity with only user data. */
  ref: string | null;
  label: string;
  hidden: boolean;
  tags: EntityTags;
  time_created: string;
  time_updated: string;
  time_deleted: string | null;
};

export type BackendCanvasAnnotation = {
  canvas_id: number;
  id: number;
  content: string;
  x: number;
  y: number;
  width: number;
  height: number;
  time_created: string;
  time_updated: string;
  time_deleted: string | null;
};

export type BackendCanvasGraph = {
  nodes: BackendCanvasNode[];
  edges: BackendCanvasEdge[];
  annotations?: BackendCanvasAnnotation[];
  tags: ResultSetTags | null;
};

// ---------------------------------------------------------------------------
// Submission types (sent to backend for create/merge)
// ---------------------------------------------------------------------------

export type GraphSubmissionNodeData = {
  id: string;
  aras: string[];
  descriptions: string[];
  names: string[];
  types: string[];
  synonyms: string[];
  curies: string[];
  provenance: unknown[];
  tags: EntityTags;
  source_time: string;
  annotations?: unknown;
  signature: string;
};

export type GraphSubmissionNode = {
  x: number;
  y: number;
  hidden?: boolean;
  label?: string;
  data: GraphSubmissionNodeData;
};

export type GraphSubmissionEdgeData = {
  id: string;
  subject: string;
  object: string;
  predicate: string;
  aras: string[];
  is_root: boolean;
  knowledge_level: string;
  description: string | null;
  predicate_url: string | null;
  predicate_rank: number | null;
  provenance: unknown[];
  publications: Record<string, unknown>;
  metadata: unknown;
  trials: unknown[];
  drug_labels: unknown[];
  tags: EntityTags;
  source_time: string;
  signature: string;
};

export type GraphSubmissionEdge = {
  hidden?: boolean;
  label?: string;
  data: GraphSubmissionEdgeData;
};

export type GraphSubmission = {
  nodes: GraphSubmissionNode[];
  edges: GraphSubmissionEdge[];
  tag_descriptions?: ResultSetTags;
  source?: {
    query_ref: string;
    result_ref: string;
  };
};

export type GraphSelection = {
  nodes?: number[];
  edges?: number[];
  annotations?: number[];
};

export type GraphGeometry = {
  nodes?: Array<{
    id: number;
    x: number;
    y: number;
  }>;
  annotations?: Array<{
    id: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }>;
};

export type SaveGeometryOptions = {
  immediate?: boolean;
};

export type CreateCanvasAnnotationRequest = {
  content: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type UpdateCanvasAnnotationTextRequest = {
  content: string;
};

export type UpdateCanvasElementRequest = {
  label?: string;
  hidden?: boolean;
};

// ---------------------------------------------------------------------------
// Internal frontend types (consumed by components and hooks)
// ---------------------------------------------------------------------------

export type CanvasLayout = 'horizontal' | 'vertical' | 'concentric' | 'custom';

export type Canvas = {
  id: number;
  label: string;
  layout: CanvasLayout;
  nodes: Record<string, CanvasNode>;
  edges: Record<string, CanvasEdge>;
  tags: ResultSetTags | null;
  queryRef: string | null;
  resultRef: string | null;
  annotations: CanvasAnnotation[];
  timeCreated: string;
  /** Local edit clock. Reducers stamp this optimistically, so it may run ahead of the server. */
  timeUpdated: string;
  /**
   * The server's time_updated for the graph data this canvas currently holds. Written only from
   * backend payloads, never by a reducer, so comparing it against a freshly listed time_updated
   * detects edits made in another tab or on another machine. Compared as an opaque string.
   */
  serverTimeUpdated: string;
  graphLoaded?: boolean;
  /**
   * True once the server has listed this canvas. A canvas created here has not been listed yet, so
   * a poll response that predates the create legitimately omits it; once the server has listed it,
   * a later omission means it was deleted somewhere else. Without this, absence from a list is
   * ambiguous and the two cases cannot be told apart.
   */
  serverKnown?: boolean;
  /**
   * Bumped each time sync replaces this canvas with server state. Consumers holding derived state
   * built from the old graph (undo stacks, cached entity detail) watch this to know to drop it.
   */
  syncGeneration?: number;
};

export type CanvasNode = {
  id: string;
  /** The server's canvas entity id (the backend row's `id`), not its Translator data id. 0 until the server has seen it. */
  entityId: number;
  ref: string;
  names: string[];
  types: string[];
  curies: string[];
  x: number;
  y: number;
  hidden: boolean;
  tags: EntityTags;
};

export type CanvasEdge = Partial<ResultEdge> &
  Pick<ResultEdge, 'id' | 'subject' | 'object' | 'predicate' | 'tags'> & {
  /** The server's canvas entity id (the backend row's `id`), not its Translator data id. 0 until the server has seen it. */
  entityId: number;
  ref: string;
  subjectEntityId: number;
  objectEntityId: number;
  hidden: boolean;
};

export type CanvasAnnotation = {
  id: string;
  /** The server's canvas entity id (the backend row's `id`), not its Translator data id. 0 until the server has seen it. */
  entityId: number;
  text: string;
  position: { x: number; y: number };
  width: number;
  height: number;
  timeCreated: string;
};

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

// ---------------------------------------------------------------------------
// Canvas detail API response types (SummaryNode/SummaryEdge.to_raw_obj())
// ---------------------------------------------------------------------------

export type CanvasNodeDetail = {
  id: string;
  signature?: string;
  aras: string[];
  descriptions: string[];
  names: string[];
  types: string[];
  synonyms: string[];
  curies: string[];
  provenance: string[];
  annotations?: Annotation;
  source_time: string | null;
  tags: EntityTags;
};

export type CanvasEdgeDetail = {
  id: string;
  signature?: string;
  aras: string[];
  is_root: boolean;
  knowledge_level: string;
  description: string | null;
  subject: string;
  object: string;
  predicate: string;
  predicate_url: string | null;
  provenance: EdgeProvenance[];
  publications: Record<string, { id: string; support: PublicationSupport; infores: string }[]>;
  metadata: EdgeMetadata | null;
  trials: string[];
  drug_labels?: DrugLabelRef[];
  source_time: string | null;
  tags: EntityTags;
};
