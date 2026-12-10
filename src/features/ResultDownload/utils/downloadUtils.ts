import { ResultSet, Result, ResultNode, ResultEdge, Path } from "@/features/ResultList/types/results.d";
import { getNodeSpecies, getEdgeProvenance, getPublicationSource } from "@/features/ResultList/slices/resultsSlice";
import { DrugLabelObject, PublicationObject, TrialObject } from "@/features/Evidence/types/evidence";
import { SaveGroup } from "@/features/UserAuth/utils/userApi";
import { getDistinctDrugLabelIds } from "@/features/Evidence/utils/drugLabels";
import {
  DownloadScope,
  DownloadOptions,
  ExportedResultSet,
  ExportedResult,
  ExportedNode,
  ExportedEdge,
  ExportedPath,
  ExportedPublication,
  ExportedTrial,
  ExportFormat,
} from "@/features/ResultDownload/types/download.d";
import { exportToCSV } from "@/features/Core/utils/csvUtils";
import { triggerDownload, sanitizeForFilename } from '@/features/Core/utils/fileDownloadUtils';
import { getLocalDateStamp } from '@/features/Core/utils/dateHelpers';
import { replaceTreatWithImpact } from '@/features/Core/utils/stringFormatters';
import { displayScore } from "@/features/ResultList/utils/scoring";
import { trackEvent } from '@/features/Analytics/utils/dataLayer';

/**
 * Returns results based on the specified scope
 */
export const getResultsByScope = (
  scope: DownloadScope,
  allResults: Result[],
  filteredResults: Result[],
  userSaves: SaveGroup | null
): Result[] => {
  switch (scope) {
    case 'full':
      return allResults;
    case 'filtered':
      return filteredResults;
    case 'bookmarked': {
      if (!userSaves?.saves) return [];
      const bookmarkedIds = new Set<string>();
      // Iterate over Map values
      for (const save of userSaves.saves.values()) {
        if (save.object_ref) {
          bookmarkedIds.add(save.object_ref);
        }
      }
      return allResults.filter(result => bookmarkedIds.has(result.id));
    }
    default:
      return allResults;
  }
};

/**
 * Gets the count of results for each scope
 */
export const getScopeCounts = (
  allResults: Result[],
  filteredResults: Result[],
  userSaves: SaveGroup | null
): { full: number; filtered: number; bookmarked: number } => {
  let bookmarkedCount = 0;
  if (userSaves?.saves) {
    const bookmarkedIds = new Set<string>();
    // Iterate over Map values
    for (const save of userSaves.saves.values()) {
      if (save.object_ref) {
        bookmarkedIds.add(save.object_ref);
      }
    }
    bookmarkedCount = allResults.filter(result => bookmarkedIds.has(result.id)).length;
  }

  return {
    full: allResults.length,
    filtered: filteredResults.length,
    bookmarked: bookmarkedCount,
  };
};

/**
 * Adds the publications, trials, and drug labels an edge references to the given collections.
 */
const collectEdgeEvidence = (
  edge: ResultEdge,
  resultSet: ResultSet,
  publications: { [key: string]: PublicationObject },
  trials: { [key: string]: TrialObject },
  drugLabels: { [key: string]: DrugLabelObject }
): void => {
  // edge.publications structure: { [groupingKey]: Array<{id: string, support: ...}> }
  // The actual publication IDs are in the nested array elements
  for (const pubRef of Object.values(edge.publications ?? {}).flat()) {
    if (pubRef.id && resultSet.data.publications[pubRef.id]) {
      publications[pubRef.id] = resultSet.data.publications[pubRef.id];
    }
  }

  for (const trialId of edge.trials ?? []) {
    if (resultSet.data.trials[trialId]) {
      trials[trialId] = resultSet.data.trials[trialId];
    }
  }

  for (const label of edge.drug_labels ?? []) {
    if (resultSet.data.drug_labels[label.id]) {
      drugLabels[label.id] = resultSet.data.drug_labels[label.id];
    }
  }
};

/**
 * Collects all related entities (nodes, edges, paths, publications, trials, drug labels)
 * referenced by the selected results
 */
export const collectRelatedEntities = (
  results: Result[],
  resultSet: ResultSet
): {
  nodes: { [key: string]: ResultNode };
  edges: { [key: string]: ResultEdge };
  paths: { [key: string]: Path };
  publications: { [key: string]: PublicationObject };
  trials: { [key: string]: TrialObject };
  drugLabels: { [key: string]: DrugLabelObject };
} => {
  const nodes: { [key: string]: ResultNode } = {};
  const edges: { [key: string]: ResultEdge } = {};
  const paths: { [key: string]: Path } = {};
  const publications: { [key: string]: PublicationObject } = {};
  const trials: { [key: string]: TrialObject } = {};
  const drugLabels: { [key: string]: DrugLabelObject } = {};

  const processedPathIds = new Set<string>();
  const processedEdgeIds = new Set<string>();

  const collectFromPath = (pathId: string) => {
    if (processedPathIds.has(pathId)) return;
    processedPathIds.add(pathId);

    const path = resultSet.data.paths[pathId];
    if (!path) return;

    paths[pathId] = path;

    // Process subgraph elements (alternating nodes and edges)
    path.subgraph.forEach((elementId, index) => {
      if (index % 2 === 0) {
        // Node
        if (resultSet.data.nodes[elementId]) {
          nodes[elementId] = resultSet.data.nodes[elementId];
        }
      } else {
        // Edge
        if (!processedEdgeIds.has(elementId) && resultSet.data.edges[elementId]) {
          processedEdgeIds.add(elementId);
          const edge = resultSet.data.edges[elementId];
          edges[elementId] = edge;
          collectEdgeEvidence(edge, resultSet, publications, trials, drugLabels);
        }
      }
    });
  };

  // Process each result
  results.forEach(result => {
    // Add subject and object nodes
    if (resultSet.data.nodes[result.subject]) {
      nodes[result.subject] = resultSet.data.nodes[result.subject];
    }
    if (resultSet.data.nodes[result.object]) {
      nodes[result.object] = resultSet.data.nodes[result.object];
    }

    // Process paths
    result.paths.forEach(pathIdOrObj => {
      const pathId = typeof pathIdOrObj === 'string' ? pathIdOrObj : pathIdOrObj.id;
      if (pathId) {
        collectFromPath(pathId);
      }
    });
  });

  return { nodes, edges, paths, publications, trials, drugLabels };
};

/**
 * Cleans a node by removing internal fields
 * @param node The node object
 * @param nodeId The node ID (from dictionary key, used if node.id is undefined)
 */
const cleanNode = (node: ResultNode, nodeId: string): ExportedNode => ({
  id: node.id || nodeId,
  names: node.names,
  types: node.types,
  curies: node.curies,
  descriptions: node.descriptions,
  species: getNodeSpecies(node),
  provenance: node.provenance,
  synonyms: node.synonyms,
  aras: node.aras,
});

/**
 * Cleans an edge by removing internal fields
 * @param edge The edge object
 * @param edgeId The edge ID (from dictionary key, used if edge.id is undefined)
 */
const cleanEdge = (edge: ResultEdge, edgeId: string, resultSet: ResultSet): ExportedEdge => ({
  id: edge.id || edgeId,
  subject: edge.subject,
  object: edge.object,
  predicate: edge.predicate,
  predicate_url: edge.predicate_url,
  knowledge_level: edge.knowledge_level,
  provenance: getEdgeProvenance(resultSet, edge),
  publications: edge.publications,
  trials: edge.trials,
  drug_labels: getDistinctDrugLabelIds(edge.drug_labels),
  aras: edge.aras,
  description: edge.description,
});

/**
 * Cleans a result by removing internal fields
 */
const cleanResult = (result: Result): ExportedResult => ({
  id: result.id,
  drug_name: result.drug_name,
  subject: result.subject,
  object: result.object,
  paths: result.paths.map(p => (typeof p === 'string' ? p : p.id || '')),
  score: result.score ? displayScore(result.score, 2) : '0.00',
  scoreComponents: result.scores
});

/**
 * Cleans a path by removing internal fields
 */
const cleanPath = (path: Path, pathId: string): ExportedPath => ({
  id: path.id || pathId,
  subgraph: path.subgraph,
  aras: path.aras,
});

/**
 * Cleans a publication by removing internal fields
 * @param pub The publication object
 * @param pubId The publication ID (from dictionary key, used if pub.id is undefined)
 */
const cleanPublication = (pub: PublicationObject, pubId: string, resultSet: ResultSet): ExportedPublication => ({
  id: pub.id || pubId,
  url: pub.url,
  source: pub.source ?? getPublicationSource(resultSet, pub.infores?.[0]),
  support: pub.support,
  knowledgeLevel: pub.knowledgeLevel,
});

/**
 * Cleans a trial by removing internal fields
 * @param trial The trial object
 * @param trialId The trial ID (from dictionary key, used if trial.id is undefined)
 */
const cleanTrial = (trial: TrialObject, trialId: string): ExportedTrial => ({
  id: trial.id || trialId,
  title: trial.title,
  url: trial.url,
  phase: trial.phase,
  size: trial.size,
  start_date: trial.start_date,
  status: trial.status,
  type: trial.type,
});

/**
 * Cleans all entities by removing internal fields
 */
export const cleanResultSet = (
  results: Result[],
  entities: ReturnType<typeof collectRelatedEntities>,
  resultSet: ResultSet,
  options: DownloadOptions
): ExportedResultSet => {
  const cleanedNodes: { [key: string]: ExportedNode } = {};
  const cleanedEdges: { [key: string]: ExportedEdge } = {};
  const cleanedPaths: { [key: string]: ExportedPath } = {};
  const cleanedPublications: { [key: string]: ExportedPublication } = {};
  const cleanedTrials: { [key: string]: ExportedTrial } = {};

  // Clean nodes (excluding specified types if configured)
  Object.entries(entities.nodes).forEach(([id, node]) => {
    if (!options.excludeNodeTypes?.includes(node.types[0])) {
      cleanedNodes[id] = cleanNode(node, id);
    }
  });

  // Clean edges
  Object.entries(entities.edges).forEach(([id, edge]) => {
    cleanedEdges[id] = cleanEdge(edge, id, resultSet);
    // replace any instances of "treats" or "treat" with "impacts" or "impact" in the predicate
    cleanedEdges[id].predicate = replaceTreatWithImpact(cleanedEdges[id].predicate);
  });

  // Clean paths
  Object.entries(entities.paths).forEach(([id, path]) => {
    cleanedPaths[id] = cleanPath(path, id);
  });

  // Clean publications
  Object.entries(entities.publications).forEach(([id, pub]) => {
    cleanedPublications[id] = cleanPublication(pub, id, resultSet);
  });

  // Clean trials
  Object.entries(entities.trials).forEach(([id, trial]) => {
    cleanedTrials[id] = cleanTrial(trial, id);
  });

  return {
    meta: {
      aras: resultSet.data.meta.aras,
      qid: resultSet.data.meta.qid,
      timestamp: resultSet.data.meta.timestamp,
      export_time: new Date().toISOString(),
      scope: options.scope,
      format: options.format,
      resultCount: results.length,
    },
    results: results.map(cleanResult),
    nodes: cleanedNodes,
    edges: cleanedEdges,
    paths: cleanedPaths,
    publications: cleanedPublications,
    trials: cleanedTrials,
    drug_labels: entities.drugLabels,
  };
};

/**
 * Converts the result set to a JSON string
 */
export const exportToJSON = (exportedResultSet: ExportedResultSet): string => {
  return JSON.stringify(exportedResultSet, null, 2);
};

/**
 * Generates a filename for the export
 */
export const generateFilename = (scope: DownloadScope, format: ExportFormat, queryTitle?: string): string => {
  const date = getLocalDateStamp();
  const sanitizedTitle = queryTitle ? sanitizeForFilename(queryTitle) : '';
  const titlePart = sanitizedTitle ? `${sanitizedTitle}` : '';
  return `${titlePart}_${scope}_results_${date}.${format}`;
};

export interface DownloadResultSources {
  allResults: Result[];
  filteredResults: Result[];
  userSaves: SaveGroup | null;
}

/**
 * Main export function that orchestrates the entire download process
 */
export const downloadResults = (
  resultSet: ResultSet,
  sources: DownloadResultSources,
  options: DownloadOptions,
  queryTitle?: string
): void => {
  // Get results based on scope
  const scopedResults = getResultsByScope(options.scope, sources.allResults, sources.filteredResults, sources.userSaves);

  if (scopedResults.length === 0) {
    console.warn('No results to export for the selected scope');
    return;
  }

  // Collect related entities
  const entities = collectRelatedEntities(scopedResults, resultSet);

  // Clean the result set
  const cleanedResultSet = cleanResultSet(scopedResults, entities, resultSet, options);

  // Generate filename
  const filename = generateFilename(options.scope, options.format, queryTitle);

  // Tracked after the empty-scope bail-out, so this counts files that are
  // actually produced rather than clicks on the download button.
  trackEvent('results_downloaded', {
    export_format: options.format,
    download_scope: options.scope,
    result_count: scopedResults.length,
  });

  if (options.format === 'json') {
    const jsonContent = exportToJSON(cleanedResultSet);
    triggerDownload(jsonContent, filename, 'application/json');
  } else {
    const csvContent = exportToCSV(cleanedResultSet);
    triggerDownload(csvContent, filename, 'text/csv');
  }
};
