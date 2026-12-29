import { Result, ResultSet, Path } from "@/features/ResultList/types/results";
import { getPathById, getNodeById, getEdgeById } from "@/features/ResultList/slices/resultsSlice";
import { SummaryPayload, SummaryResult, SummaryPathObject, SummaryNodeObject, SummaryEdgeObject } from "../types/summarization";
import { QueryType } from "@/features/Query/types/querySubmission";
import { Config } from "@/features/UserAuth/types/user";
import { getClinicalTrialUrl, getPmcUrl, getPubmedUrl } from "@/features/Core/utils/sourceLinks";

/** Query template 0 is the only one whose payload the summarizer understands. */
const SUMMARIZABLE_QUERY_TYPE_ID = 0;

/**
 * Whether the per-result summary button should be offered for a query.
 * @param {QueryType | null} queryType The query template the results came from
 * @param {Config | null} config The backend config
 * @returns {boolean} True when summarization is enabled, supported, and has an endpoint
 */
export const isResultSummaryEnabled = (
  queryType: QueryType | null,
  config: Config | null,
): boolean => queryType?.id === SUMMARIZABLE_QUERY_TYPE_ID
  && !!config?.include_summarization
  && !!config.summarizer?.endpoint;

/**
 * Whether the config turns summarization on but supplies no endpoint to call, which
 * hides the summary button. Seen when the backend predates the `summarizer` entry.
 * @param {Config | null} config The backend config
 * @returns {boolean} True when the flag is on and the endpoint is missing or empty
 */
export const isSummaryEndpointMissing = (config: Config | null): boolean =>
  !!config?.include_summarization && !config.summarizer?.endpoint;

const citationLink = (href: string, label: string): string =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;

const digitsOf = (mention: string): string => mention.replace(/\D+/g, '');

const pubmedLink = (id: string): string => citationLink(getPubmedUrl(id), `PMID:${id}`);

// "PMID", "PMIDs" or "PubMed ID(s)", with an optional colon or hash before the number.
const PMID_PREFIX = String.raw`(?:PMIDs?|PubMed\s+IDs?)\s*[:#]?\s*`;
const PMID_PREFIX_PATTERN = new RegExp(PMID_PREFIX, 'gi');
// One citation, or a list under a single prefix ("PMIDs 1442369, 20301421 and 31234567"). Numbers
// after the first need seven digits or more, so a year or a count that follows a citation
// ("PMID 1442369, 2020, in 35000 patients") is not taken for another one. Articles older than
// about 1976 have shorter ids, and are only linked when they carry a prefix of their own.
const PMID_PATTERN = new RegExp(
  String.raw`\b${PMID_PREFIX}\d{1,8}(?:\s*(?:[,;]|,?\s+and\b)\s*(?:${PMID_PREFIX})?\d{7,8})*\b`,
  'gi',
);

/** Identifiers the summarizer cites in prose, and how each mention becomes a link to its source. */
const CITATION_LINKS: { pattern: RegExp; replace: (match: string) => string }[] = [
  {
    pattern: /\bPMC[:\s]?\d+\b/g,
    replace: match => {
      const id = digitsOf(match);
      return citationLink(getPmcUrl(id), `PMC${id}`);
    },
  },
  {
    pattern: PMID_PATTERN,
    // Every number in the mention is cited on its own, so a list gives one link per article.
    replace: match => match.replace(PMID_PREFIX_PATTERN, '').replace(/\d+/g, pubmedLink),
  },
  {
    pattern: /\bNCT\d+\b/g,
    replace: match => citationLink(getClinicalTrialUrl(match), match),
  },
];

/**
 * Turns the summarizer's markdown-ish output into the HTML the modal renders:
 * bold runs become <strong>, and cited identifiers become links to their source.
 * @param {string} text Raw output text from one stream event
 * @returns {string} HTML string, still to be sanitized before rendering
 */
export const formatSummaryText = (text: string): string => {
  const withEmphasis = text
    .replace(/\.\*\*/g, '.<br />**')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  return CITATION_LINKS.reduce(
    (formatted, { pattern, replace }) => formatted.replace(pattern, match => replace(match)),
    withEmphasis
  );
};

/**
 * Converts a Result and its context into the summary endpoint spec.
 * @param {Result} result The Result object
 * @param {ResultSet} resultSet The full ResultSet containing all nodes, edges, and paths
 * @param {string} diseaseId The disease curie string
 * @param {string} diseaseName The disease name
 * @param {string} diseaseDescription The disease description
 * @returns {SummaryPayload} The summary payload object
 */
export function resultToSummarySpec(
  resultSet: ResultSet,
  result: Result,
  diseaseId: string,
  diseaseName: string,
  diseaseDescription: string
): SummaryPayload {

  // Get initial Path objects from result.paths
  const initialPaths: Path[] = result.paths
    .map(p => (typeof p === "string" ? getPathById(resultSet, p) : p))
    .filter((p): p is Path => !!p);

  // A compressed path stands in for several concrete ones, so send those rather
  // than the placeholder. Support paths are not included: the result set no
  // longer carries them.
  const allPathIDs = new Set<string>(
    initialPaths.flatMap(p => p.compressedIDs ?? (p.id ? [p.id] : []))
  );

  // Collect all node and edge IDs from all relevant paths
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  allPathIDs.forEach(pid => {
    const path = getPathById(resultSet, pid);
    if (path) {
      path.subgraph.forEach((id, i) => {
        if (i % 2 === 0) {
          nodeIds.add(id);
        } else {
          edgeIds.add(id);
        }
      });
    }
  });

  // Build the summary result object
  const summaryResult: SummaryResult = {
    id: result.id,
    subject: result.subject,
    object: result.object,
    "drug name": result.drug_name,
    paths: Array.from(allPathIDs),
  };

  // Build the paths object
  const summaryPaths: SummaryPathObject = {};
  allPathIDs.forEach(pid => {
    const path = getPathById(resultSet, pid);
    if (path) {
      summaryPaths[pid] = { subgraph: path.subgraph };
    }
  });

  // Build the nodes object
  const summaryNodes: SummaryNodeObject = {};
  nodeIds.forEach(nid => {
    const node = getNodeById(resultSet, nid);
    if (node) {
      summaryNodes[nid] = { names: node.names, types: node.types };
    }
  });

  // Build the edges object
  const summaryEdges: SummaryEdgeObject = {};

  edgeIds.forEach(eid => {
    const edge = getEdgeById(resultSet, eid);
    if (edge) {
      summaryEdges[eid] = {
        subject: edge.subject,
        predicate: edge.predicate,
        object: edge.object,
        publications: edge.publications,
        trials: edge.trials,
      };
    }
  });

  return {
    results: [summaryResult],
    paths: summaryPaths,
    nodes: summaryNodes,
    edges: summaryEdges,
    disease: diseaseId,
    disease_name: diseaseName,
    disease_description: diseaseDescription,
  };
}

/**
 * Plain-text form of a summary's HTML, for copying to the clipboard.
 * @param {string} html The formatted summary
 * @returns {string} The summary text, with line breaks kept
 */
export const summaryHtmlToText = (html: string): string => {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n');
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? '';
  return text.replace(/\n{3,}/g, '\n\n').trim();
};
