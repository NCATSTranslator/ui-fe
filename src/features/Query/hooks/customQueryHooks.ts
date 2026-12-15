import { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import debounce from 'lodash/debounce';
import { Example, QueryItem, AutocompleteItem, AutocompleteConfig, ExampleQueries, QueryType } from '@/features/Query/types/querySubmission';
import { filterAndSortExamples, getAutocompleteTerms } from '@/features/Query/utils/autocompleteFunctions';
import { defaultQueryFilterFactory } from '@/features/Query/utils/queryTypeFilters';
import { queryTypeAnnotator } from '@/features/Query/utils/queryTypeAnnotators';
import { combinedQueryFormatter } from '@/features/Query/utils/queryTypeFormatters';
import { getResultsShareURLPath, getPathfinderResultsShareURLPath, getLookupResultsShareURLPath } from '@/features/Core/utils/web';
import { API_PATH_PREFIX, fetchSessionStatus, isSessionStatusValid } from '@/features/UserAuth/utils/userApi';
import { buildInitialQueryItemState } from '@/features/Query/utils/queryInitState';
import { autocompleteItemFromNodeParams } from '@/features/Query/hooks/queryInitHelpers';
import { useStateSyncedTo } from '@/features/Query/hooks/useStateSyncedTo';
import { useClearHomeQueryNodeParams } from '@/features/Query/hooks/useClearHomeQueryNodeParams';
import { currentConfig, currentUser, setCurrentUser } from '@/features/UserAuth/slices/userSlice';
import { errorToast, unauthorizedErrorToast, unsupportedSmartQueryCategoryToast } from '@/features/Core/utils/toastMessages';
import { noop } from '@/features/Core/utils/constants';
import { trackEvent } from '@/features/Analytics/utils/dataLayer';
import type { AnalyticsEventMap, QueryTypeName } from '@/features/Analytics/types/analytics';

/** The backend has accepted a submission once it returns the new query's pk with a complete status. */
const isAcceptedSubmission = (data: { data?: unknown; status?: string }): boolean =>
  !!data.data && data.status === 'complete';

type QuerySubmittedParams = Omit<AnalyticsEventMap['query_submitted'], 'query_type' | 'project_attached' | 'logged_in'>;

/** Reports query_submitted only for a submission the backend accepted, so call sites need no guard. */
const trackAcceptedQuerySubmission = (
  data: { data?: unknown; status?: string },
  queryType: QueryTypeName,
  projectId: string | undefined,
  isLoggedIn: boolean,
  params: QuerySubmittedParams,
): void => {
  if (!isAcceptedSubmission(data)) return;
  trackEvent('query_submitted', {
    query_type: queryType,
    project_attached: projectId ? 'true' : 'false',
    logged_in: isLoggedIn ? 'true' : 'false',
    ...params,
  });
};

const trackQuerySubmissionFailed = (queryType: QueryTypeName, error: unknown): void => {
  trackEvent('query_submission_failed', {
    query_type: queryType,
    error_message: error instanceof Error ? error.message : 'unknown',
  });
};

export const NAME_RESOLVER_FALLBACK_ENDPOINT = 'https://name-lookup.transltr.io/lookup';

export const HOME_QUERY_AUTOCOMPLETE_CONFIG: AutocompleteConfig = {
  functions: {
    filter: defaultQueryFilterFactory,
    annotate: queryTypeAnnotator,
    format: combinedQueryFormatter,
  },
  limitTypes: [
    "Drug",
    "ChemicalEntity",
    "Disease",
    "Gene",
    "SmallMolecule",
    "PhenotypicFeature",
    "BiologicalProcess",
    "AnatomicalEntity",
    "CellLine",
  ],
  limitPrefixes: [],
  excludePrefixes: ["UMLS"],
};

/**
 * Custom hook that resolves the name resolver lookup endpoint from config,
 * falling back to the default public endpoint when config is unavailable.
 *
 * @returns {string} The name resolver lookup endpoint URL.
 */
export const useNameResolverEndpoint = (): string => {
  const config = useSelector(currentConfig);
  const endpoint = config?.name_resolver.endpoint;
  return useMemo(
    () => endpoint
      ? `${endpoint}/lookup`
      : NAME_RESOLVER_FALLBACK_ENDPOINT,
    [endpoint]
  );
};

/**
 * Custom hook that filters and sorts cached queries into categorized example queries.
 * Memoizes the result to prevent unnecessary recalculations on re-renders.
 *
 * @param {Example[] | undefined} cachedQueries - Array of cached query objects to filter and sort
 * @returns Object containing categorized example queries:
 *   - exampleDiseases: Drug-related queries
 *   - exampleChemsUp: Gene queries with 'increased' direction
 *   - exampleChemsDown: Gene queries with 'decreased' direction
 *   - exampleGenesUp: Chemical queries with 'increased' direction
 *   - exampleGenesDown: Chemical queries with 'decreased' direction
 */
export const useExampleQueries = (cachedQueries: Example[] | undefined): ExampleQueries  => {
  return useMemo(() => {
    if (!cachedQueries) return {
      exampleDiseases: [],
      exampleChemsUp: [],
      exampleChemsDown: [],
      exampleGenesUp: [],
      exampleGenesDown: []
    };

    return {
      exampleDiseases: filterAndSortExamples(cachedQueries, 'drug'),
      exampleChemsUp: filterAndSortExamples(cachedQueries, 'gene', 'increased'),
      exampleChemsDown: filterAndSortExamples(cachedQueries, 'gene', 'decreased'),
      exampleGenesUp: filterAndSortExamples(cachedQueries, 'chemical', 'increased'),
      exampleGenesDown: filterAndSortExamples(cachedQueries, 'chemical', 'decreased'),
    };
  }, [cachedQueries]);
};

const SUBMISSION_ERROR_TEXT = "We were unable to submit your query at this time. Please attempt to submit it again or try again later.";

type QuerySubmissionResponse = { data: string; status?: string };

/** The request body for a query (minus its project, which runSubmission attaches) plus the analytics attributes describing it. */
interface SubmissionRequest {
  body: object;
  analytics: QuerySubmittedParams;
}

interface SubmissionOptions {
  /** Only navigate when the backend accepted the query (single queries); others navigate regardless. */
  requireAccepted?: boolean;
  /** From the results page, open the new query in a new tab instead of navigating. */
  openInNewTabFromResults?: boolean;
}

/** The login the app was relying on for a submission is no longer valid. */
class SessionExpiredError extends Error {
  constructor() {
    super('Session expired');
    this.name = 'SessionExpiredError';
  }
}

/** POSTs a query request and returns the parsed response. */
const postQuery = async (body: object): Promise<QuerySubmissionResponse> => {
  const response = await fetch(`${API_PATH_PREFIX}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  // The backend only refuses a submission for want of a login when it names a project.
  if (response.status === 401)
    throw new SessionExpiredError();
  return response.json();
};

const singleSubmission = (item: QueryItem, node: NonNullable<QueryItem['node']>): SubmissionRequest => ({
  body: {
    curie: node.id,
    type: item.type.targetType,
    direction: item.type.direction,
    node_one_label: node.label,
  },
  analytics: {
    query_template_id: String(item.type.id),
    query_template_label: item.type.label,
    subject_category: item.type.filterType,
    object_category: item.type.targetType,
  },
});

const pathfinderSubmission = (itemOne: AutocompleteItem, itemTwo: AutocompleteItem, middleType?: string) => {
  const subjectType = itemOne?.types?.[0] ?? "";
  const objectType = itemTwo?.types?.[0] ?? "";
  const constraint = middleType?.replace("biolink:", "");
  const request: SubmissionRequest = {
    body: {
      type: 'pathfinder',
      subject: { id: itemOne.id, category: subjectType },
      object: { id: itemTwo.id, category: objectType },
      constraint: middleType || null,
      node_one_label: itemOne.label,
      node_two_label: itemTwo.label,
    },
    analytics: { subject_category: subjectType, object_category: objectType, constraint_category: constraint },
  };
  return { request, constraint };
};

const lookupSubmission = (item: AutocompleteItem, objectCategory: string) => {
  const rawCategory = objectCategory.replace("biolink:", "");
  const subjectType = item.types?.[0] || "";
  const request: SubmissionRequest = {
    body: {
      type: 'lookup',
      subject: { id: item.id, category: subjectType },
      object: { category: rawCategory },
      node_one_label: item.label,
    },
    analytics: { subject_category: subjectType, object_category: rawCategory },
  };
  return { request, rawCategory };
};

/**
 * The login-dependent parts of a submission. The backend accepts a query without a session, so a
 * lapsed login would otherwise go through anonymously and never reach the user's query history:
 * the session is confirmed before anything is sent, and if it has lapsed the user is told and
 * marked logged out, so they can log back in or knowingly submit without an account.
 */
const useSubmissionLogin = () => {
  const dispatch = useDispatch();
  // undefined while the app's own session check is still in flight.
  const user = useSelector(currentUser);

  /**
   * Resolves whether the submission is being made as a logged-in user, asking the backend unless
   * the visitor is known to be logged out. Throws SessionExpiredError when a login the app was
   * relying on has lapsed. While the login state is still loading there is no login to lapse, so
   * the backend's answer simply decides it.
   */
  const confirmLogin = useCallback(async (): Promise<boolean> => {
    if (user === null) return false;
    const sessionValid = isSessionStatusValid(await fetchSessionStatus('GET'));
    if (user && !sessionValid) throw new SessionExpiredError();
    return sessionValid;
  }, [user]);

  /**
   * Reports a failed submission to the user and analytics. A lapsed login is reported as such and
   * the user marked logged out. A visitor who was never logged in has no login to lapse: a refusal
   * for them (e.g. from a backend that still requires a login to submit) is an ordinary failure.
   */
  const reportFailure = useCallback((type: QueryTypeName, error: unknown, wasLoggedIn: boolean) => {
    console.error(error);
    if (error instanceof SessionExpiredError && wasLoggedIn) {
      dispatch(setCurrentUser(null));
      unauthorizedErrorToast();
      return;
    }
    trackQuerySubmissionFailed(type, error);
    errorToast(SUBMISSION_ERROR_TEXT);
  }, [dispatch]);

  return { isKnownLoggedIn: !!user, confirmLogin, reportFailure };
};

/**
 * Custom hook that manages query submission logic including API calls, error handling,
 * navigation, and Redux state updates. Provides loading state and submission function.
 *
 * @param {'single' | 'pathfinder'} queryType - Type of query: 'single' for regular queries, 'pathfinder' for dual-item queries
 * @param {boolean} shouldNavigate - Whether to navigate to the results page
 * @param {() => void} submissionCallback - Callback function to call when a query is submitted
 * @returns Object containing:
 *   - isLoading: Boolean indicating if a query is currently being submitted
 *   - setIsLoading: Function to manually set loading state
 *   - submitQuery: Async function to submit a query item to the API
 *   - submitPathfinderQuery: Async function to submit a pathfinder query with two items
 */
export const useQuerySubmission = (queryType: 'single' | 'pathfinder' | 'lookup' = 'single', shouldNavigate: boolean = true, submissionCallback: () => void = noop) => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const navigate = useNavigate();
  const config = useSelector(currentConfig);
  const { isKnownLoggedIn, confirmLogin, reportFailure } = useSubmissionLogin();

  // Shared tail of an accepted submission: notify the caller, then go to the new query's results unless told not to.
  const completeSubmission = useCallback((newQueryPath: string, openInNewTabFromResults: boolean) => {
    submissionCallback();
    if (!shouldNavigate) {
      setIsLoading(false);
      return;
    }
    if (openInNewTabFromResults && window.location.href.includes('results')) {
      setIsLoading(false);
      window.open(newQueryPath, "_blank", "noopener");
      return;
    }
    navigate(`/${newQueryPath}`);
  }, [navigate, shouldNavigate, submissionCallback]);

  // Posts a query, reports the outcome, and navigates to its results page.
  // Failures are reported here (toast + analytics) and never rethrown: no caller
  // awaits these, so a rethrow would only surface as an unhandled rejection.
  // Nothing is posted until the login the submission is made under is confirmed.
  const runSubmission = useCallback(async (
    type: QueryTypeName,
    requestedProjectId: string | undefined,
    { body, analytics }: SubmissionRequest,
    buildResultsPath: (data: QuerySubmissionResponse) => string,
    { requireAccepted = false, openInNewTabFromResults = false }: SubmissionOptions = {},
  ) => {
    setIsLoading(true);
    // Starts from the login the app believes it has, so that a check which finds it lapsed is reported as such.
    let isLoggedIn = isKnownLoggedIn;
    try {
      isLoggedIn = await confirmLogin();
      // Only a logged-in user can attach a query to a project; a project left selected from before a logout is ignored.
      const projectId = isLoggedIn ? requestedProjectId : undefined;
      const data = await postQuery({ ...body, pid: projectId || null });
      trackAcceptedQuerySubmission(data, type, projectId, isLoggedIn, analytics);
      if (requireAccepted && !isAcceptedSubmission(data))
        throw new Error(`Query submission not accepted (status: ${data.status ?? 'none'})`);
      completeSubmission(buildResultsPath(data), openInNewTabFromResults);
    } catch (error) {
      reportFailure(type, error, isLoggedIn);
      setIsLoading(false);
    }
  }, [completeSubmission, confirmLogin, reportFailure, isKnownLoggedIn]);

  const submitQuery = useCallback(async (item: QueryItem, projectId?: string) => {
    const node = item?.node;
    if (!node) {
      console.error("No node attached to query item, unable to submit");
      return;
    }
    await runSubmission('single', projectId, singleSubmission(item, node),
      (data) => getResultsShareURLPath({
        label: node.label || "",
        nodeID: node.id || "",
        typeID: item.type.id,
        resultID: '0',
        pk: data.data,
        shouldHash: config?.include_hashed_parameters,
      }),
      { requireAccepted: true, openInNewTabFromResults: true });
  }, [config, runSubmission]);

  const submitPathfinderQuery = useCallback(async (itemOne: AutocompleteItem, itemTwo: AutocompleteItem, middleType?: string, projectId?: string) => {
    const { request, constraint } = pathfinderSubmission(itemOne, itemTwo, middleType);
    await runSubmission('pathfinder', projectId, request,
      (data) => getPathfinderResultsShareURLPath({ itemOne, itemTwo, resultID: '0', constraint, pk: data.data, shouldHash: config?.include_hashed_parameters }));
  }, [config, runSubmission]);

  const submitLookupQuery = useCallback(async (item: AutocompleteItem, objectCategory: string, projectId?: string) => {
    const { request, rawCategory } = lookupSubmission(item, objectCategory);
    await runSubmission('lookup', projectId, request,
      (data) => getLookupResultsShareURLPath(item, rawCategory, '0', data.data, config?.include_hashed_parameters));
  }, [config, runSubmission]);

  return {
    isLoading,
    setIsLoading,
    submitQuery: queryType === 'single' ? submitQuery : undefined,
    submitPathfinderQuery: queryType === 'pathfinder' ? submitPathfinderQuery : undefined,
    submitLookupQuery: queryType === 'lookup' ? submitLookupQuery : undefined,
  };
};

/**
 * Custom hook that manages autocomplete functionality including debounced API calls,
 * loading states, and autocomplete item management. Provides a 750ms debounced
 * query function to reduce API calls during user typing. Input is trimmed before
 * use, so the length gate, the request, and the formatters all see the same string.
 * Autocomplete fetch only runs when the trimmed input is at least 2 characters;
 * shorter input clears suggestions. A fetch is skipped when the trimmed input and
 * config match the last one queried (e.g. only surrounding whitespace changed).
 *
 * @param {AutocompleteConfig} config - Configuration object containing functions, types, and prefixes
 * @param {string} nameResolverEndpoint - API endpoint URL for name resolution
 * @returns Object containing:
 *   - autocompleteItems: Array of autocomplete suggestions or null
 *   - loadingAutocomplete: Boolean indicating if autocomplete is loading
 *   - delayedQuery: Debounced function to trigger autocomplete search
 *   - clearAutocompleteItems: Function to clear autocomplete suggestions
 *   - autocompleteVisibility: Boolean controlling visibility of autocomplete dropdown
 *   - setAutocompleteVisibility: Function to control autocomplete visibility
 */
export const useAutocomplete = (
  config: AutocompleteConfig,
  nameResolverEndpoint: string
) => {
  const [autocompleteItems, setAutoCompleteItems] = useState<AutocompleteItem[] | null>(null);
  const [autocompleteVisibility, setAutocompleteVisibility] = useState<boolean>(true);
  const [loadingAutocomplete, setLoadingAutocomplete] = useState<boolean>(false);

  // Internal ref to capture latest config for debounced callback
  // This prevents stale closures while avoiding debounce recreation
  const configRef = useRef(config);
  configRef.current = config;

  // Monotonic id so only the latest in-flight request may update state
  const requestIdRef = useRef(0);

  // Last trimmed text + config a fetch was started for, so an input that differs
  // only by surrounding whitespace does not refetch the same suggestions
  const lastQueryRef = useRef<{ text: string; config: AutocompleteConfig } | null>(null);

  const delayedQuery = useMemo(
    () => debounce(
      (rawInputText: string) => {
        const inputText = rawInputText.trim();
        if (inputText.length < 2) {
          requestIdRef.current += 1;
          lastQueryRef.current = null;
          setAutoCompleteItems(null);
          setLoadingAutocomplete(false);
          return;
        }
        const config = configRef.current;
        if (config.functions) {
          const lastQuery = lastQueryRef.current;
          if (lastQuery && lastQuery.text === inputText && lastQuery.config === config) {
            // No fetch means no loading change to reveal the list, so reveal it here
            // (e.g. it was hidden by selecting an item before the text was edited)
            setAutocompleteVisibility(true);
            return;
          }
          lastQueryRef.current = { text: inputText, config };
          const requestId = ++requestIdRef.current;
          setLoadingAutocomplete(true);
          getAutocompleteTerms(inputText, config, nameResolverEndpoint)
            .then((items) => {
              if (requestId !== requestIdRef.current) return;
              setAutoCompleteItems(items);
            })
            .catch((error) => {
              if (requestId !== requestIdRef.current) return;
              // Allow the same text to be retried after a failed fetch
              lastQueryRef.current = null;
              console.log(error);
            })
            .finally(() => {
              if (requestId !== requestIdRef.current) return;
              setLoadingAutocomplete(false);
            });
        }
      },
      750
    ),
    [nameResolverEndpoint]
  );

  useEffect(() => {
    return () => {
      delayedQuery.cancel();
      requestIdRef.current += 1;
      lastQueryRef.current = null;
    };
  }, [delayedQuery]);

  const clearAutocompleteItems = useCallback(() => {
    delayedQuery.cancel();
    requestIdRef.current += 1;
    lastQueryRef.current = null;
    setAutoCompleteItems(null);
    setLoadingAutocomplete(false);
  }, [delayedQuery]);

  return {
    autocompleteItems,
    loadingAutocomplete,
    autocompleteVisibility,
    delayedQuery,
    setAutocompleteVisibility,
    clearAutocompleteItems
  };
};

/**
 * Custom hook that derives autocomplete configuration from a QueryType.
 * Returns a memoized config object that stays in sync with the query type.
 *
 * @param {QueryType} queryType - The query type to derive config from
 * @returns {AutocompleteConfig} Memoized configuration object for useAutocomplete
 */
export const useAutocompleteConfig = (queryType: QueryType): AutocompleteConfig => {
  return useMemo(() => ({
    functions: queryType.functions,
    limitTypes: queryType.filterType ? [queryType.filterType] : [],
    limitPrefixes: queryType.limitPrefixes,
    excludePrefixes: queryType.excludePrefixes,
  }), [queryType.functions, queryType.filterType, queryType.limitPrefixes, queryType.excludePrefixes]);
};

/**
 * Custom hook that manages query item state with proper prop synchronization.
 * When props change, state automatically resets to reflect the new values.
 *
 * @param {QueryType | null} initPresetTypeObject - Initial query type object or null to use default
 * @param {string | null} initNodeLabelParam - Initial node label parameter from URL or props
 * @param {string | null} initNodeIdParam - Initial node ID parameter from URL or props
 * @returns Object containing:
 *   - queryItem: Current query item with type and node information
 *   - setQueryItem: Function to update the current query item
 *   - inputText: Current input text value
 *   - setInputText: Function to update input text
 *   - clear: Function to reset state to initial values
 */
export { autocompleteItemFromNodeParams } from '@/features/Query/hooks/queryInitHelpers';
export { useStateSyncedTo } from '@/features/Query/hooks/useStateSyncedTo';

export const useSyncedAutocompleteFromNodeParams = (
  initNodeIdParam: string | null | undefined,
  initNodeLabelParam: string | null | undefined,
  initNodeCategoryParam?: string | null,
) => {
  const clearHomeQueryNodeParams = useClearHomeQueryNodeParams();
  const initItem = useMemo(
    () => autocompleteItemFromNodeParams(initNodeIdParam, initNodeLabelParam, initNodeCategoryParam),
    [initNodeIdParam, initNodeLabelParam, initNodeCategoryParam],
  );
  const initInputText = initNodeLabelParam || initNodeIdParam || '';
  const [queryItem, setQueryItem] = useStateSyncedTo(initItem);
  const [inputText, setInputText] = useStateSyncedTo(initInputText);

  const clear = useCallback(() => {
    setQueryItem(null);
    setInputText('');
    clearHomeQueryNodeParams();
  }, [setQueryItem, setInputText, clearHomeQueryNodeParams]);

  return { queryItem, setQueryItem, inputText, setInputText, clear };
};

export const useQueryItem = (
  initPresetTypeObject: QueryType | null,
  initNodeLabelParam: string | null,
  initNodeIdParam: string | null,
  initNodeCategoryParam?: string | null,
) => {
  const initState = useMemo(
    () => buildInitialQueryItemState(
      initPresetTypeObject,
      initNodeLabelParam,
      initNodeIdParam,
      initNodeCategoryParam,
    ),
    [initPresetTypeObject, initNodeIdParam, initNodeLabelParam, initNodeCategoryParam],
  );
  const toastKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!initState.categoryUnsupported) return;
    const toastKey = initNodeCategoryParam ?? '';
    if (toastKeyRef.current === toastKey) return;
    toastKeyRef.current = toastKey;
    unsupportedSmartQueryCategoryToast();
  }, [initState.categoryUnsupported, initNodeCategoryParam]);

  const { queryItem: initQueryItem, inputText: initInputText } = initState;
  const nodeParamsKey = `${initNodeIdParam ?? ''}|${initNodeLabelParam ?? ''}|${initNodeCategoryParam ?? ''}`;
  const hasNodeParams = !!(initNodeIdParam || initNodeLabelParam || initNodeCategoryParam);

  // Sync queryItem from URL prefills when they appear/change, but not when they are
  // cleared — clearing must keep the current query type (init falls back to queryTypes[0]).
  const [queryItem, setQueryItem] = useState(initQueryItem);
  useEffect(() => {
    if (!hasNodeParams) return;
    setQueryItem(initQueryItem);
  }, [hasNodeParams, nodeParamsKey, initQueryItem]);

  const [inputText, setInputText] = useStateSyncedTo(initInputText, nodeParamsKey);
  const clearHomeQueryNodeParams = useClearHomeQueryNodeParams();

  // Clear the selected entity while keeping the current query type.
  // Do not reset to initQueryItem — when landing from canvas/node URL params,
  // that would re-apply the prefilled node instead of clearing.
  // Also strip those URL params so a remount/refresh cannot re-prefill.
  const clear = useCallback(() => {
    setQueryItem((prev) => ({ type: prev.type, node: null }));
    setInputText('');
    clearHomeQueryNodeParams();
  }, [setQueryItem, setInputText, clearHomeQueryNodeParams]);

  return {
    queryItem,
    setQueryItem,
    inputText,
    setInputText,
    clear
  };
};
