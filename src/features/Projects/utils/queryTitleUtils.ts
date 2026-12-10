import { capitalizeAllWords, capitalizeFirstLetter } from '@/features/Core/utils/stringFormatters';
import { getDataFromQueryVar } from '@/features/Core/utils/urlHelpers';
import { UserQueryObject } from '@/features/Projects/types/projects.d';
import { getTypeIDFromType } from '@/features/Projects/utils/utilities';
import { queryTypes } from '@/features/Query/utils/queryTypes';
import { getBiolinkCategoryDisplay } from '@/features/Query/utils/biolinkCategories';
import { QueryType } from '@/features/Query/types/querySubmission';

/**
 * Generates the title of a query from decoded results URL params.
 * Shared by breadcrumbs and the browser tab title so they stay in sync.
 * @param {string} decodedParams - Decoded query string (e.g. from useDecodedParams)
 * @returns {string} The title of the query
 */
export const getQueryTitleFromDecodedParams = (decodedParams: string): string => {
  const queryType = getDataFromQueryVar("t", decodedParams);
  const nodeOneLabel = (queryType === "p" || queryType === "l")
    ? getDataFromQueryVar("lone", decodedParams)
    : getDataFromQueryVar("l", decodedParams) || '';
  const nodeTwoLabel = queryType === "p" ? getDataFromQueryVar("ltwo", decodedParams) : '';
  let constraint = null;
  if (queryType === "p") {
    constraint = getDataFromQueryVar("c", decodedParams);
  } else if (queryType === "l") {
    constraint = getDataFromQueryVar("cat", decodedParams);
  }

  return generateQueryTitle(queryType, nodeOneLabel || '', nodeTwoLabel || '', constraint);
};

/**
 * Generates the title of a query based on the query object
 * @param {UserQueryObject} query - The query to generate the title for
 * @returns {string} The title of the query
 */
export const generateQueryTitleFromQueryObject = (query: UserQueryObject): string => {
  if(query.data.title)
    return query.data.title;

  const queryType = query.data.query.type;
  const nodeOneLabel = query.data.query.node_one_label || query.data.query.subject?.id || '';
  const nodeTwoLabel = query.data.query.node_two_label || query.data.query.object?.id || '';
  const constraint = queryType === 'lookup'
    ? query.data.query.object?.category || null
    : query.data.query.constraint || null;

  // Smart query types are stored as targetType strings ('chemical', 'gene', 'drug'),
  // which are ambiguous without direction — resolve to the numeric query type ID.
  const resolvedQueryType = (queryType === 'pathfinder' || queryType === 'lookup')
    ? queryType
    : getTypeIDFromType(queryType, query.data.query.direction ?? null).toString();

  return generateQueryTitle(resolvedQueryType, nodeOneLabel, nodeTwoLabel, constraint);
}

/**
 * Generates the title of a query based on the query type and direction
 * @param {string} queryTypeId - The type of the query
 * @param {string} nodeOneLabel - The label of the first node
 * @param {string} nodeTwoLabel - The label of the second node
 * @param {string | null} constraint - The constraint of the query
 * @returns {string} The title of the query
 */
export const generateQueryTitle = (queryTypeId: string | null, nodeOneLabel: string, nodeTwoLabel: string, constraint: string | null): string => {
  let title = 'No title available';

  if(queryTypeId === 'p' || queryTypeId === 'pathfinder') {
    const constraintLabel = constraint ? getBiolinkCategoryDisplay(constraint) : null;
    title = constraintLabel
      ? `${capitalizeAllWords(nodeOneLabel)} and ${capitalizeAllWords(nodeTwoLabel)} — ${constraintLabel} Connections`
      : `${capitalizeAllWords(nodeOneLabel)} and ${capitalizeAllWords(nodeTwoLabel)}`;
  } else if(queryTypeId === 'l' || queryTypeId === 'lookup') {
    const constraintLabel = constraint ? getBiolinkCategoryDisplay(constraint, true) : null;
    title = constraintLabel
      ? `${capitalizeAllWords(nodeOneLabel)} — ${constraintLabel} Lookup`
      : `${capitalizeAllWords(nodeOneLabel)} — Lookup`;
  } else {
    const queryTypeObject = queryTypes.find(type => type.targetType === queryTypeId || type.id === parseInt(queryTypeId || '0'));
    if(queryTypeObject)
      title = generateSmartQueryTitle(queryTypeObject, nodeOneLabel);
    else
      console.warn(`Query type object not found for query type: ${queryTypeId}`);
  }

  return title;
}

/**
 * Generates the title of a smart query based on the query type object and node one label
 * @param {QueryType} queryTypeObject - The query type object
 * @param {string} nodeOneLabel - The label of the first node
 * @returns {string} The title of the smart query
 */
const generateSmartQueryTitle = (queryTypeObject: QueryType, nodeOneLabel: string) => {
  if(queryTypeObject.targetType === 'chemical') {
    if(queryTypeObject.direction === 'increased')
      return `${nodeOneLabel} — Chemical Upregulators`;
    else 
      return `${nodeOneLabel} — Chemical Downregulators`;
  } else if(queryTypeObject.targetType === 'gene') {
    if(queryTypeObject.direction === 'increased')
      return `${nodeOneLabel} — Gene Upregulation`;
    else 
      return `${nodeOneLabel} — Gene Downregulation`;
  }
  return `${nodeOneLabel} — ${capitalizeFirstLetter(queryTypeObject.targetType)}s`;
}

/**
 * Extracts all unique curies from an array of titles
 * @param {string[]} titles - Array of title strings
 * @returns {string[]} Array of unique curie strings
 */
export const extractAllCuriesFromTitles = (titles: string[]): string[] => {
  const curieSet = new Set<string>();
  titles.forEach(title => {
    const titleCuries = findAllCuriesInTitle(title);
    titleCuries.forEach(curie => curieSet.add(curie));
  });
  return Array.from(curieSet);
};

/**
 * Find all curies in the query title
 * @param {string} title - The title to check
 * @returns {string[]} Array of all curies found in the title
 */
export const findAllCuriesInTitle = (title: string): string[] => {
  const curieRegex = /\b[A-Za-z]\w*:[A-Za-z0-9_-]+\b/g;
  const matches = title.match(curieRegex);
  return matches || [];
}

/**
 * Replaces curies in a title with their resolved names
 * @param {string} title - The original title
 * @param {Record<string, string>} resolvedNames - Mapping of curie to resolved name
 * @returns {string} The title with curies replaced by resolved names
 */
export const replaceCuriesInTitle = (
  title: string, 
  resolvedNames: Record<string, string>
): string => {
  const titleCuries = findAllCuriesInTitle(title);
  
  if (titleCuries.length === 0 || Object.keys(resolvedNames).length === 0) {
    return title;
  }
  
  let newTitle = title;
  
  // Replace each curie with its resolved name
  titleCuries.forEach(curie => {
    const resolvedName = resolvedNames[curie];
    if (resolvedName && resolvedName !== curie) {
      newTitle = newTitle.replace(curie, resolvedName);
    }
  });
  
  return newTitle;
};

/**
 * Determines if a title has been updated (different from original)
 * @param {string} originalTitle - The original title
 * @param {string} updatedTitle - The updated title
 * @returns {boolean} True if the title has been updated
 */
export const hasTitleBeenUpdated = (originalTitle: string, updatedTitle: string): boolean => {
  return updatedTitle !== originalTitle;
};

/**
 * Creates an updated query object with a new title
 * @param {UserQueryObject} query - The original query object
 * @param {string} newTitle - The new title to set
 * @returns {UserQueryObject} The updated query object
 */
export const createUpdatedQueryWithTitle = (
  query: UserQueryObject, 
  newTitle: string
): UserQueryObject => {
  return {
    ...query,
    data: {
      ...query.data,
      title: newTitle
    }
  };
};

// Separates the query terms from the descriptive suffix of a generated title (e.g. " — Gene Connections")
const TITLE_SUFFIX_SEPARATOR = ' — ';
// Joins the two terms of a pathfinder title
const PATHFINDER_TERM_SEPARATOR = ' and ';

export interface QueryTitleSegment {
  text: string;
  /** True for the queried terms, false for connecting text (the "and", the em dash and the suffix) */
  isTerm: boolean;
}

export interface QueryTitlePiece extends QueryTitleSegment {
  /** True when the piece is part of a search term match */
  isMatch: boolean;
}

/**
 * Finds where the " and " joining the two terms of a pathfinder title starts
 * @param {string} terms - The terms portion of the title (e.g. "Asthma and Albuterol")
 * @param {string | null} nodeOneLabel - The label of the first node, if known
 * @returns {number} The index of the separator, or -1 if it can't be determined unambiguously
 */
const findPathfinderSeparatorIndex = (terms: string, nodeOneLabel?: string | null): number => {
  // Prefer the known first label, since a term can itself contain " and "
  if(nodeOneLabel && terms.toLowerCase().startsWith(`${nodeOneLabel.toLowerCase()}${PATHFINDER_TERM_SEPARATOR}`))
    return nodeOneLabel.length;

  const firstIndex = terms.indexOf(PATHFINDER_TERM_SEPARATOR);
  return firstIndex === terms.lastIndexOf(PATHFINDER_TERM_SEPARATOR) ? firstIndex : -1;
}

/**
 * Splits a query title into its terms and the text connecting them, so the terms can be emphasized
 * @param {string} title - The title of the query
 * @param {UserQueryObject['data']['query']} query - The query the title belongs to
 * @returns {QueryTitleSegment[]} The segments of the title, in order
 */
export const getQueryTitleSegments = (title: string, query: UserQueryObject['data']['query']): QueryTitleSegment[] => {
  const suffixIndex = title.lastIndexOf(TITLE_SUFFIX_SEPARATOR);
  const terms = suffixIndex === -1 ? title : title.slice(0, suffixIndex);
  const suffix = suffixIndex === -1 ? '' : title.slice(suffixIndex);

  const segments: QueryTitleSegment[] = [];
  const separatorIndex = query.type === 'pathfinder' ? findPathfinderSeparatorIndex(terms, query.node_one_label) : -1;
  if(separatorIndex === -1) {
    segments.push({ text: terms, isTerm: true });
  } else {
    segments.push(
      { text: terms.slice(0, separatorIndex), isTerm: true },
      { text: PATHFINDER_TERM_SEPARATOR, isTerm: false },
      { text: terms.slice(separatorIndex + PATHFINDER_TERM_SEPARATOR.length), isTerm: true },
    );
  }
  segments.push({ text: suffix, isTerm: false });

  return segments.filter(segment => segment.text.length > 0);
}

/**
 * Splits title segments further around case-insensitive matches of a search term,
 * so a match can be highlighted even when it spans more than one segment
 * @param {QueryTitleSegment[]} segments - The segments of the title
 * @param {string} searchTerm - The search term to mark matches of
 * @returns {QueryTitlePiece[]} The pieces of the title, in order
 */
export const getHighlightedTitlePieces = (segments: QueryTitleSegment[], searchTerm?: string): QueryTitlePiece[] => {
  const title = segments.map(segment => segment.text).join('');
  const haystack = title.toLowerCase();
  const needle = searchTerm?.toLowerCase() || '';

  const matches: [number, number][] = [];
  if(needle) {
    let index = haystack.indexOf(needle);
    while(index !== -1) {
      matches.push([index, index + needle.length]);
      index = haystack.indexOf(needle, index + needle.length);
    }
  }

  let offset = 0;
  return segments.flatMap(segment => {
    const start = offset;
    const end = start + segment.text.length;
    offset = end;

    const innerCuts = matches.flat().filter(cut => cut > start && cut < end);
    const cuts = [...new Set([start, ...innerCuts, end])].sort((a, b) => a - b);

    return cuts.slice(0, -1).map((cut, i) => ({
      text: title.slice(cut, cuts[i + 1]),
      isTerm: segment.isTerm,
      isMatch: matches.some(([matchStart, matchEnd]) => cut >= matchStart && cut < matchEnd),
    }));
  });
}
