import { useState, useEffect } from 'react';
import cloneDeep from 'lodash/cloneDeep';
import { get, post, put, remove, fetchWithErrorHandling } from '@/features/Core/utils/web';
import { QueryType } from '@/features/Query/types/querySubmission';
import { Path, Result, ResultBookmark, ResultEdge, ResultNode, ResultSet } from '@/features/ResultList/types/results';
import { ApiKey, CreateApiKeyResponse, Preferences, PreferencesContainer, PrefObject, SessionStatus, User, Config } from '@/features/UserAuth/types/user';
import { isConfig } from '@/features/UserAuth/types/checkers';
import { setCurrentUser, setCurrentConfig, setCurrentPrefs, currentUser } from '@/features/UserAuth/slices/userSlice';
import { useDispatch, useSelector } from 'react-redux';
import { getEdgeById, getNodeById, getPathById, getPubById } from '@/features/ResultList/slices/resultsSlice';
import { DrugLabelObject, PublicationObject } from '@/features/Evidence/types/evidence';
import { getDistinctDrugLabelIds } from '@/features/Evidence/utils/drugLabels';
import { defaultPrefs } from '@/features/UserAuth/utils/userDefaults';
import { formatPrefs, parsePreferencesResponse } from '@/features/UserAuth/utils/formatPrefs';
import { getFullPathname } from '@/features/Core/utils/urlHelpers';
import { Location as RouterLocation } from 'react-router-dom';

// Base API path prefix
export const API_PATH_PREFIX = '/api/v1';
// API path for user-related endpoints.
const userApiPath = `${API_PATH_PREFIX}/users/me`;

/**
 * Converts preference keys to user-friendly strings for display purposes.
 * 
 * @param {string} prefKey - The key of the preference to be converted.
 * @returns {string} The user-friendly string representation of the preference key.
 */
export const prefKeyToString = (prefKey: string): string => {
  switch (prefKey) {
    case "result_sort":
      return "Sort results by";
    case "results_per_page":
      return "Results to show per page";
    case "graph_layout":
      return "Graph layout";
    case "path_show_count":
      return "Number of paths to show";
    case "evidence_sort":
      return "Sort evidence by";
    case "evidence_per_page":
      return "Publications to show per page";
    default: 
      return `No label provided for ${prefKey}`;
  }
}


interface QueryObject {
  type: QueryType | null; 
  nodeId: number | string;
  nodeLabel: string;
  nodeDescription: string;
  pk: string;
  submitted_time: string; 
  resultSet: ResultSet;
}

export interface Save {
  id: number | string | null;
  label: string;
  user_id: string | null;
  save_type: string;
  notes: string;
  ars_pkey: string;
  object_ref: string;
  time_created: string | null;
  time_updated: string | null;
  data: {
    item: ResultBookmark;
    type: string;
    query: QueryObject;
  };
}

export interface SaveGroup {
  saves: Map<string, Save>;
  query: QueryObject;
}

type SetUserSavesFunction = (e: { [key: string]: SaveGroup }) => void;

/**
 * Retrieves and optionally sets the current user's saved items via the provided callback.
 * 
 * @param {Function} [setUserSaves] - An optional setter function to update state with retrieved saves.
 * @returns {Promise<Object>} A promise that resolves to the formatted saves object.
 */
export const getSaves = async (
    setUserSaves: SetUserSavesFunction | undefined = () => {}
  ): Promise<{ [key: string]: SaveGroup }> => {
    let saves = await getAllUserSaves();
    const formattedSaves = formatUserSaves(saves);

    if(setUserSaves !== undefined) {
      setUserSaves(formattedSaves);
    }
    
    return formattedSaves;
}

/**
 * Formats an array of user saves into a more convenient structure.
 * 
 * @param {Array} saves - The array of save objects to format.
 * @returns {Object} The formatted saves, organized by primary key.
 */
const formatUserSaves = (saves: Save[]): { [key: string]: SaveGroup } => {
  let newSaves: { [key: string]: SaveGroup } = {};
  for(const save of saves) {
    if(!save?.data?.query)
      continue;

    if(!Object.prototype.hasOwnProperty.call(newSaves, save.ars_pkey)) {
      newSaves[save.ars_pkey] = {
        saves: new Map([[save.object_ref, save]]),
        query: save.data.query
      };
    } else {
      newSaves[save.ars_pkey].saves.set(save.object_ref, save);
    }
  }
  // return only saves from after Jan 1, 2024
  const cutoffDate = new Date('2024-01-01');
  const filteredSaves = Object.fromEntries(
    Object.entries(newSaves).filter(([, value]) => {
      return new Date(value.query.submitted_time) >= cutoffDate;
    })
  );
  return filteredSaves;
}

interface FormattedBookmarkObjectParams {
  bookmarkType?: string;
  bookmarkName: string;
  notes?: string;
  queryNodeID: number | string | undefined;
  queryNodeLabel?: string;
  queryNodeDescription?: string;
  typeObject: QueryType | null;
  saveItem: ResultBookmark;
  pk: string;
  resultSet: ResultSet;
}

/**
 * Constructs a save object for bookmarking based on the provided parameters
 *
 * @param {FormattedBookmarkObjectParams} params - The bookmark parameters.
 * @param {string} [params.bookmarkType="result"] - The type of the bookmark (e.g., "result").
 * @param {string} params.bookmarkName - The name of the bookmark.
 * @param {string} [params.notes=""] - Additional notes associated with the bookmark.
 * @param {number} params.queryNodeID - The ID of the query node related to the bookmark.
 * @param {string} [params.queryNodeLabel=""] - The label of the query node.
 * @param {string} [params.queryNodeDescription=""] - The description of the query node.
 * @param {Object} params.typeObject - The type object associated with the bookmark.
 * @param {Object} params.saveItem - The item to be saved.
 * @param {string} params.pk - The primary key associated with the save.
 * @returns {Save} The formatted bookmark object.
 */
export const getFormattedBookmarkObject = ({
    bookmarkType = "result",
    bookmarkName,
    notes = "",
    queryNodeID,
    queryNodeLabel = "",
    queryNodeDescription = "",
    typeObject,
    saveItem,
    pk,
    resultSet
  }: FormattedBookmarkObjectParams): Save => { 

    let queryObject = getQueryObjectForSave({
      nodeID: queryNodeID,
      nodeLabel: queryNodeLabel,
      nodeDescription: queryNodeDescription,
      typeObject,
      pk,
      resultSet
    });
    return { 
      save_type: "bookmark", 
      label: bookmarkName, 
      notes: notes, 
      ars_pkey: pk, 
      object_ref: saveItem.id, 
      id: "",
      user_id: "",
      time_created: "",
      time_updated: "",
      data: {
        type: bookmarkType,
        query: queryObject,
        item: saveItem
      }
    }
}

interface QueryObjectForSaveParams {
  nodeID?: number | string;
  nodeLabel?: string;
  nodeDescription?: string;
  typeObject: QueryType | null;
  pk: string;
  resultSet: ResultSet;
}

/**
 * Constructs a query object for saving, encapsulating node and type details.
 *
 * @param {QueryObjectForSaveParams} params - The query object parameters.
 * @param {number} [params.nodeID=0] - The ID of the node related to the save.
 * @param {string} [params.nodeLabel=""] - The label of the node.
 * @param {string} [params.nodeDescription=""] - The description of the node.
 * @param {Object} params.typeObject - The type object for the save.
 * @param {string} params.pk - The primary key for the save.
 * @returns {Object} The constructed query object.
 */
export const getQueryObjectForSave = ({
    nodeID = 0,
    nodeLabel = "",
    nodeDescription = "",
    typeObject,
    pk,
    resultSet
  }: QueryObjectForSaveParams): QueryObject => {
    return {
      type: typeObject, 
      nodeId: nodeID,
      nodeLabel: nodeLabel,
      nodeDescription: nodeDescription,
      pk: pk, 
      submitted_time: new Date().toString(),
      resultSet: resultSet
    }
}

/**
 * Fetches the current user's profile.
 * 
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - A handler function for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - A handler function for fetch errors.
 * @returns {Promise<Object>} A promise that resolves to the user profile data.
 */
export const getUserProfile = async (
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ) => {
    return getUserData(`${userApiPath}`, httpErrorHandler, fetchErrorHandler);
}

/**
 * Fetches the current user's preferences.
 * 
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - A handler function for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - A handler function for fetch errors.
 * @returns {Promise<Object>} A promise that resolves to the user preferences data.
 */
export const getUserPreferences = async (
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ): Promise<PreferencesContainer> => {
    return getUserData(`${userApiPath}/preferences`, httpErrorHandler, fetchErrorHandler);
}

/**
 * Fetches the current user's API keys.
 *
 * @param {boolean} [doIncludeRevoked=false] - Whether to include revoked keys in the result.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - A handler function for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - A handler function for fetch errors.
 * @returns {Promise<ApiKey[]>} A promise that resolves to the user's API keys.
 */
export const getUserApiKeys = async (
    doIncludeRevoked: boolean = false,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ): Promise<ApiKey[]> => {
    const qp = doIncludeRevoked ? '?include_revoked=true' : '';
    return getUserData(`${userApiPath}/api-keys${qp}`, httpErrorHandler, fetchErrorHandler);
}

/**
 * Creates a new API key for the current user. The response carries the key itself, which the
 * server cannot return again -- surface it to the user immediately or it is lost.
 *
 * @param {string} name - A label used to identify the key later.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - A handler function for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - A handler function for fetch errors.
 * @returns {Promise<CreateApiKeyResponse>} A promise resolving to the new key and its metadata.
 */
export const createUserApiKey = async (
    name: string,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ): Promise<CreateApiKeyResponse> => {
    const response = await fetchUserData<CreateApiKeyResponse>(
      async () => await post(`${userApiPath}/api-keys`, { name: name }),
      httpErrorHandler,
      fetchErrorHandler
    );

    if(response === undefined || response === null)
      throw new Error('Failed to create API key.');

    return response;
}

/**
 * Revokes one of the current user's API keys. The key stops working immediately.
 *
 * @param {string} keyId - The ID of the key to revoke.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - A handler function for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - A handler function for fetch errors.
 * @returns {Promise<boolean>} Indicates success or failure of the revocation.
 */
export const revokeUserApiKey = async (
    keyId: string,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ): Promise<boolean> => {
    return deleteUserData(`${userApiPath}/api-keys/${keyId}`, httpErrorHandler, fetchErrorHandler);
}

/**
 * Fetches all saves for the current user, with an option to include deleted saves.
 * 
 * @param {boolean} [doIncludeDeleted=false] - Whether to include deleted saves in the result.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - A handler function for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - A handler function for fetch errors.
 * @returns {Promise<Object>} A promise that resolves to the saves data.
 */
export const getAllUserSaves = async (
    doIncludeDeleted: boolean = false,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ): Promise<Save[]>  => {
    const qp = doIncludeDeleted ? '?include_deleted=true' : '';
    return getUserData(`${userApiPath}/saves${qp}`, httpErrorHandler, fetchErrorHandler);
}

/**
 * Fetches a specific save by ID for the current user.
 * 
 * @param {string} saveId - The ID of the save to fetch.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - Custom handler for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - Custom handler for fetch errors.
 * @returns {Promise<Save>} The requested save data.
 */
export const getUserSave = async (
    saveId: string,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ): Promise<Save> => {
    return getUserData(`${userApiPath}/saves/${saveId}`, httpErrorHandler, fetchErrorHandler);
}

/**
 * Updates the current user's preferences.
 * 
 * @param {Preferences} preferences - The new preferences to be updated.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - Custom handler for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - Custom handler for fetch errors.
 * @returns {Promise<boolean>} Indicates success or failure of the update operation.
 */
export const updateUserPreferences = async (
    preferences: Preferences,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler, 
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ) => {
    const body = { preferences: cloneDeep(preferences) };
    return postUserData(`${userApiPath}/preferences`, body, httpErrorHandler, fetchErrorHandler);
}

/**
 * Creates a new save for the current user.
 * 
 * @param {Object} saveObj - The object containing the save data.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - Custom handler for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - Custom handler for fetch errors.
 * @returns {Promise<boolean>} Indicates success or failure of the save operation.
 */
export const createUserSave = async (
    saveObj: Save,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ) => {
    return postUserData(`${userApiPath}/saves`, saveObj, httpErrorHandler, fetchErrorHandler);
}

/**
 * Updates a specific save for the current user by save ID, handling any HTTP or fetch errors.
 * 
 * @param {string} saveId - The ID of the save to be updated.
 * @param {Object} saveObj - The updated save data.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - Custom handler for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - Custom handler for fetch errors.
 * @returns {Promise<boolean>} Indicates success or failure of the update operation.
 */
export const updateUserSave = async (
    saveId: string,
    saveObj: Save,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ) => {
    saveObj.id = parseInt(saveId);
    return putUserData(`${userApiPath}/saves/${saveId}`, saveObj, httpErrorHandler, fetchErrorHandler);
}

/**
 * Deletes a specific save for the current user by save ID, handling any HTTP or fetch errors.
 * 
 * @param {string} saveId - The ID of the save to be deleted.
 * @param {ErrorHandler} [httpErrorHandler=defaultHttpErrorHandler] - Custom handler for HTTP errors.
 * @param {ErrorHandler} [fetchErrorHandler=defaultFetchErrorHandler] - Custom handler for fetch errors.
 * @returns {Promise<boolean>} Indicates success or failure of the deletion operation.
 */
export const deleteUserSave = async (
    saveId: string,
    httpErrorHandler: ErrorHandler = defaultHttpErrorHandler,
    fetchErrorHandler: ErrorHandler = defaultFetchErrorHandler
  ) => {
    return deleteUserData(`${userApiPath}/saves/${saveId}`, httpErrorHandler, fetchErrorHandler);                                    
}                                    

/**
 * Executes a fetch operation and processes the response.
 * 
 * @param {Function} fetchMethod - Function that performs the fetch operation.
 * @param {ErrorHandler} httpErrorHandler - Handles HTTP errors.
 * @param {ErrorHandler} fetchErrorHandler - Handles fetch errors.
 * @param {Function} successHandler - Processes successful responses, defaults to JSON parsing.
 * @returns {Promise<T | void>} Processed response data.
 */
const fetchUserData = async <T>(
    fetchMethod: () => Promise<Response>,
    httpErrorHandler: ErrorHandler,
    fetchErrorHandler: ErrorHandler,
    successHandler: SuccessHandler<T> = (resp: Response): Promise<T> => resp.json() as Promise<T>
  ): Promise<T | void> => {
    try {
      const resp = await fetchMethod();
      if(!resp.ok) { 
        httpErrorHandler(new Error(`HTTP Error: ${resp.statusText}`));
      } else {
        return successHandler(resp);
      }
    } catch (fetchError) {
      fetchErrorHandler(fetchError instanceof Error ? fetchError : new Error(String(fetchError)));
    }
};



type ErrorHandler = (error: Error) => void;
type SuccessHandler<T> = (response: Response) => Promise<T>;
/**
 * Default handler for HTTP errors. Logs a message for an HTTP error and throws an error with the response status text.
 * 
 * @param {Error} error - The error object.
 */
const defaultHttpErrorHandler = (error: Error): void => {
  console.log('No error handler provided for HTTP error response');
  throw error;
};

/**
 * Default handler for fetch operation errors. Logs a message for a fetch operation error and throws an error with the fetch error message.
 * 
 * @param {Error} error - The error object.
 */
const defaultFetchErrorHandler = (error: Error): void => {
  console.log('No error handler provided for fetch error');
  throw error;
}

/**
 * Fetches user data from a specified URL.
 * 
 * @param {string} url - Endpoint URL.
 * @param {ErrorHandler} httpErrorHandler - Handles HTTP errors.
 * @param {ErrorHandler} fetchErrorHandler - Handles fetch errors.
 * @returns {Promise<Response>} User data as a JSON object.
 */
const getUserData = async <T>(
    url: string, 
    httpErrorHandler: ErrorHandler, 
    fetchErrorHandler: ErrorHandler
  ): Promise<T> => {
  const response = await fetchUserData<T>(() => get(url), httpErrorHandler, fetchErrorHandler);

  if(response === undefined) 
    throw new Error('Failed to fetch user data.');

  return response;
};

/**
 * Posts user data to a specified URL.
 * 
 * @param {string} url - Endpoint URL.
 * @param {RequestBodyType} body - Payload for the request body.
 * @param {ErrorHandler} httpErrorHandler - Handles HTTP errors.
 * @param {ErrorHandler} fetchErrorHandler - Handles fetch errors.
 * @returns {Promise<Response>} Response data.
 */
const postUserData = async <RequestBodyType>(
    url: string, 
    body: RequestBodyType, 
    httpErrorHandler: 
    ErrorHandler, fetchErrorHandler: ErrorHandler
  ) => {
  const response = await fetchUserData<Response>(async () => await post(url, body), httpErrorHandler, fetchErrorHandler);

  if(response === undefined || response === null) 
    throw new Error('Failed to post user data.');

  return response;
}

/**
 * Updates user data at a specified URL via PUT request.
 * 
 * @param {string} url - Endpoint URL.
 * @param {RequestBodyType} body - Payload for the request body.
 * @param {ErrorHandler} httpErrorHandler - Handles HTTP errors.
 * @param {ErrorHandler} fetchErrorHandler - Handles fetch errors.
 * @returns {Promise<Response>} Response data.
 */
const putUserData = async <RequestBodyType>(
    url: string, 
    body: RequestBodyType, 
    httpErrorHandler: 
    ErrorHandler, fetchErrorHandler: ErrorHandler
  ): Promise<Response> => {
    const response = await fetchUserData<Response>(async () => await put(url, body), httpErrorHandler, fetchErrorHandler);

    if(response === undefined || response === null) 
      throw new Error('Failed to put user data.');
  
    return response;
}

/**
 * Deletes user data at a specified URL.
 * 
 * @param {string} url - Endpoint URL.
 * @param {ErrorHandler} httpErrorHandler - Handles HTTP errors.
 * @param {ErrorHandler} fetchErrorHandler - Handles fetch errors.
 * @returns {Promise<boolean>} Indicates success of deletion.
 */
const deleteUserData = async (
    url: string, 
    httpErrorHandler: ErrorHandler, 
    fetchErrorHandler: ErrorHandler
  ): Promise<boolean> => {
    const response = await fetchUserData<boolean>(
      async () => await remove(url), 
      httpErrorHandler, 
      fetchErrorHandler,
      async (resp: Response): Promise<boolean> => {
        return resp.ok;
      }
    );

    if(response === undefined || response === null) 
      throw new Error('Failed to delete user data.');
  
    return response;
}



/* ========== AUTH REFACTOR ========== */


/**
 * Function to fetch the session status from the specified endpoint.
 * 
 * @param {string} method - The HTTP method to use ('GET' or 'POST').
 * @param {boolean} [expire] - Optional parameter to indicate if the session should expire.
 * @param {boolean} [refresh] - Optional parameter to indicate if the session should refresh.
 * @returns {Promise<SessionStatus>} The session status data.
 * @throws {Error} If the request fails or the response is not ok.
 */
export const fetchSessionStatus = async (method: 'GET' | 'POST', expire?: boolean, update?: boolean): Promise<SessionStatus> => {
  const ENDPOINT = `${API_PATH_PREFIX}/session/status`;
  try {
    let response: Response;

    if(method === 'POST') {
      let payload = null;
      if(!!expire) {
        payload = {expire: true};
      } else if(!!update) {
        payload = {update: true};
      }

      response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
    } else {
      response = await fetch(ENDPOINT, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    if(!response.ok) {
      throw new Error(`Unable to retrieve session status. Error: ${response.status}`);
    }

    const data: SessionStatus = await response.json();
    return data;
  } catch (err) {
    if(err instanceof Error) {
      throw new Error(`Unable to retrieve session status. Error: ${err.message}`);
    } else {
      throw new Error(`Unable to retrieve session status. Unknown error.`);
    }
  }
};

// Mirrors the backend's AuthService session status codes: these two are the only ones a request is served as a user under.
const SESSION_STATUS_TOKEN_EXPIRED = 7;
const SESSION_STATUS_VALID = 8;

/**
 * Whether a session status describes a session the backend will still act on as a logged-in user.
 * An expired token counts: the backend refreshes it on the next request. `user` alone is not enough
 * to go by, because it is still populated for an expired session.
 *
 * @param {SessionStatus} sessionStatus - The session status returned by the session status endpoint.
 * @returns {boolean} True if the session is valid.
 */
export const isSessionStatusValid = (sessionStatus: SessionStatus): boolean =>
  !!sessionStatus.user
  && (sessionStatus.status === SESSION_STATUS_VALID || sessionStatus.status === SESSION_STATUS_TOKEN_EXPIRED);

/**
 * Custom hook to fetch session status using the specified method.
 *
 * @param {string} method - The HTTP method to use ('GET' or 'POST').
 * @param {boolean} [expire] - Optional parameter to indicate if the session should expire.
 * @param {boolean} [refresh] - Optional parameter to indicate if the session should refresh.
 * @returns {[SessionStatus | null, boolean, string | null]} The session status, loading state, and error state.
 */
const useSessionStatus = (method: 'GET' | 'POST', expire?: boolean, refresh?: boolean): [SessionStatus | null, boolean, string | null] => {
  const [sessionStatus, setSessionStatus] = useState<SessionStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const dispatch = useDispatch();

  useEffect(() => {
    // An expired session still names its user, so the status decides whether anyone is logged in.
    if(!!sessionStatus) {
      dispatch(setCurrentUser(isSessionStatusValid(sessionStatus) ? sessionStatus.user : null));
    }
  }, [sessionStatus, dispatch]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await fetchSessionStatus(method, expire, refresh);
        setSessionStatus(data);
      } catch (err) {
        if(err instanceof Error) {
          setError(err.message);
        } else {
          setError('Unknown error occurred');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [method, expire, refresh]);

  return [sessionStatus, loading, error];
};

/**
 * Custom hook to fetch session status using GET method.
 *
 * @returns {[SessionStatus | null, boolean, string | null]} The session status, loading state, and error state.
 */
export const useGetSessionStatus = (): [SessionStatus | null, boolean, string | null] => {
  return useSessionStatus('GET');
};

/**
 * Custom hook to fetch session status using POST method with optional expire and refresh parameters.
 *
 * @param {boolean} [expire] - Optional parameter to indicate if the session should expire.
 * @param {boolean} [refresh] - Optional parameter to indicate if the session should refresh.
 * @returns {[SessionStatus | null, boolean, string | null]} The session status, loading state, and error state.
 */
export const usePostSessionStatus = (expire?: boolean, refresh?: boolean): [SessionStatus | null, boolean, string | null] => {
  return useSessionStatus('POST', expire, refresh);
};

/**
 * Custom hook to fetch user preferences and configuration data, then dispatch them to the Redux store.
 *
 * This hook performs two asynchronous operations:
 * 1. Fetches user preferences and dispatches them to the Redux store.
 *    - If no preferences are found, it uses default preferences.
 * 2. Fetches configuration data from a specified endpoint and dispatches it to the Redux store.
 *    - Sets the Google Analytics ID (gaID) and Google Tag Manager ID (gtmID) if they are present in the config.
 *
 * The hook accepts two functions as arguments to set the gaID and gtmID in the component state.
 * It uses the `useEffect` hook to perform the data fetching on component mount and re-fetches if the dependencies change.
 *
 * @param {function} setGaID - Function to set the Google Analytics ID.
 * @param {function} setGtmID - Function to set the Google Tag Manager ID.
 */
export const useFetchConfigAndPrefs = (userFound: boolean | undefined,  setGaID: (id: string) => void, setGtmID: (id: string) => void) => {
  const dispatch = useDispatch();

  useEffect(() => {
    const fetchPrefs = async (hasUser: boolean) => {
      let formattedPrefs: Preferences | undefined;
      if(!hasUser) {
        formattedPrefs = defaultPrefs;
        console.warn("no user available, setting to default prefs.");
      } else {
        const prefsResponse = await fetchWithErrorHandling<PreferencesContainer>(
          () => get(`${userApiPath}/preferences`),
          (error) => console.warn("no prefs found for this user, setting to default prefs.", error.message),
          (error) => console.warn("Fetch error getting user preferences:", error.message),
        ).catch(() => undefined);
        console.log("initial fetch of user prefs: ", prefsResponse);

        const storedPrefs = parsePreferencesResponse(prefsResponse);
        if(!storedPrefs) {
          formattedPrefs = defaultPrefs;
        } else {
          formattedPrefs = formatPrefs(storedPrefs);
        }
      }
      if(!!formattedPrefs) 
        dispatch(setCurrentPrefs(formattedPrefs));
    };

    const fetchConfig = async () => {
      try {
        let config = await fetchWithErrorHandling<Config>(
          () => fetch(`${API_PATH_PREFIX}/config`, {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' },
          }),
          (error: Error) => console.warn("Failed to fetch config:", error.message),
          (error: Error) => console.warn("Fetch error while getting config:", error.message),
          isConfig
        );

        if(config?.gaID)
          setGaID(config.gaID);

        // GTM is the transport for product events. The build-time value wins so a
        // deploy can point at a different container without a backend change.
        const gtmID = import.meta.env.VITE_GTM_ID || config?.gtmID;
        if(gtmID)
          setGtmID(gtmID);

        const configWithBuildInfo = {
          ...config,
          include_canvas: config.include_canvas ?? false,
          buildInfo: import.meta.env.VITE_BUILD_INFO
        };

        console.log("setting config", configWithBuildInfo);
        dispatch(setCurrentConfig(configWithBuildInfo as unknown as Config));
      } catch {
        console.warn("Config fetch failed, using default config");
        const defaultConfig: Config = {
          cached_queries: [],
          gaID: '',
          include_canvas: false,
          include_hashed_parameters: false,
          include_lookup: false,
          include_pathfinder: false,
          include_projects: false,
          include_query_status_polling: false,
          include_summarization: false,
          name_resolver: {endpoint: ''},
          social_providers: {},
          show_novelty_boost: false,
        };
        dispatch(setCurrentConfig(defaultConfig));
      }
    };

    if(typeof userFound === 'boolean') {
      fetchConfig();
      fetchPrefs(userFound);
    }
  }, [dispatch, setGaID, setGtmID, userFound]);
};

/**
 * Custom hook to retrieve the current user from the Redux store. Also provides a loading state.
 *
 * @returns {Object} An object containing the user (User | null | undefined) and loading state (boolean).
 */
export const useUser = (): [ user: User | null | undefined, loading: boolean ] => {
  const [loading, setLoading] = useState(true);
  const user = useSelector(currentUser);

  useEffect(() => {
    if (user !== undefined) 
      setLoading(false);
    
  }, [user]);

  return [ user, loading ];
};

/**
 * Resolves the string ID for a path reference, which may be a raw ID string or a Path object.
 *
 * @param {string | Path} pathRef - The original path reference (ID string or Path object).
 * @param {Path | null | undefined} resolvedPath - The resolved Path object.
 * @returns {string} The path ID, or an empty string when unavailable.
 */
const resolvePathId = (pathRef: string | Path, resolvedPath: Path | null | undefined): string =>
  (typeof pathRef === "string") ? pathRef : (resolvedPath?.id ?? "");

const getAllPathsFromResult = (resultSet: ResultSet, result: Result) => {
  let paths: {[key: string]: Path} = {};

  for(const pathID of result.paths) {
    const path = (typeof pathID === "string") ? getPathById(resultSet, pathID) : pathID;
    if(!!path)
      paths[resolvePathId(pathID, path)] = path;
  }
  return paths;
}



const getAllNodesFromPath = (resultSet: ResultSet, path: Path, nodes: {[key: string]: ResultNode}) => {
  for (let i = 0; i < path.subgraph.length; i += 2) {
    const node = getNodeById(resultSet, path.subgraph[i]); 
    if(!!node)
      nodes[path.subgraph[i]] = node;
    else 
      console.warn(`Node with ID ${path.subgraph[i]} not found in resultSet.`);
    
  }
}
const getAllEdgesFromPath = (resultSet: ResultSet, path: Path, edges: {[key: string]: ResultEdge}) => {
  for (let i = 1; i < path.subgraph.length; i += 2) {
    const edge = getEdgeById(resultSet, path.subgraph[i]);
    if(!edge)
      continue;

    edges[path.subgraph[i]] = edge;
  }
}
const getAllNodesAndEdgesFromPaths = (resultSet: ResultSet, paths: {[key: string]: Path}) => {
  let edges: {[key: string]: ResultEdge} = {};
  let nodes: {[key: string]: ResultNode} = {};

  for(const path of Object.values(paths)) {
    getAllEdgesFromPath(resultSet, path, edges);
    getAllNodesFromPath(resultSet, path, nodes);
  }

  return {nodes: nodes, edges: edges};
}
const getAllPubsFromEdges = (resultSet: ResultSet, edges: ResultEdge[]) => {
  let pubs: {[key:string]: PublicationObject} = {};
  let resultPubIDs: Set<string> = new Set<string>();
  for(const edge of edges) 
    Object.values(edge.publications).map(pubArray => pubArray.map(pub => pub.id)).flat().forEach(id=>resultPubIDs.add(id));
  
  for(const pubID of resultPubIDs) {
    let pub = getPubById(resultSet, pubID);
    if(!!pub)
      pubs[pubID] = pub;
  }
  return pubs;
}
const getAllDrugLabelsFromEdges = (resultSet: ResultSet, edges: ResultEdge[]) => {
  let drugLabels: {[key:string]: DrugLabelObject} = {};
  for(const labelID of getDistinctDrugLabelIds(edges.flatMap(edge => edge.drug_labels))) {
    const label = resultSet.data.drug_labels[labelID];
    if(!!label)
      drugLabels[labelID] = label;
  }
  return drugLabels;
}

export const generateSafeResultSet = (resultSet: ResultSet, result: Result): ResultSet => {
  const allPaths = getAllPathsFromResult(resultSet, result);
  const allSubgraphItems = getAllNodesAndEdgesFromPaths(resultSet, allPaths);
  const allPubs = getAllPubsFromEdges(resultSet, Object.values(allSubgraphItems.edges));
  const allDrugLabels = getAllDrugLabelsFromEdges(resultSet, Object.values(allSubgraphItems.edges));
  let newSave: ResultSet = {
    status: resultSet.status,
    data: {
      drug_labels: allDrugLabels,
      edges: allSubgraphItems.edges,
      errors: resultSet.data.errors,
      meta: resultSet.data.meta,
      nodes: allSubgraphItems.nodes,
      paths: allPaths,
      provenance: resultSet.data.provenance,
      publications: allPubs,
      results: [result],
      tags: resultSet.data.tags,
      trials: resultSet.data.trials
    }
  }

  return newSave;
}

export const mergeResultSets = (resultSetOne: ResultSet, resultSetTwo: ResultSet) => {
  return {
    status: resultSetTwo.status,
    data: {
      drug_labels: { ...resultSetOne.data.drug_labels, ...resultSetTwo.data.drug_labels },
      edges: { ...resultSetOne.data.edges, ...resultSetTwo.data.edges },
      errors: {
        "biothings-annotator": [
          ...(resultSetOne.data.errors["biothings-annotator"] || []),
          ...(resultSetTwo.data.errors["biothings-annotator"] || []),
        ],
        unknown: [
          ...(resultSetOne.data.errors.unknown || []),
          ...(resultSetTwo.data.errors.unknown || []),
        ],
      },
      meta: {
        aras: [...new Set([...(resultSetOne.data.meta.aras || []), ...(resultSetTwo.data.meta.aras || [])])],
        qid: resultSetTwo.data.meta.qid || resultSetOne.data.meta.qid,
        timestamp: resultSetTwo.data.meta.timestamp || resultSetOne.data.meta.timestamp,
      },
      nodes: { ...resultSetOne.data.nodes, ...resultSetTwo.data.nodes },
      paths: { ...resultSetOne.data.paths, ...resultSetTwo.data.paths },
      publications: { ...resultSetOne.data.publications, ...resultSetTwo.data.publications },
      results: [...resultSetOne.data.results, ...resultSetTwo.data.results],
      tags: { ...resultSetOne.data.tags, ...resultSetTwo.data.tags },
      trials: { ...resultSetOne.data.trials, ...resultSetTwo.data.trials },
    },
  };
}

/**
 * Type guard to check if an object is a Preferences.
 *
 * @param obj - The object to check.
 * @returns {boolean} True if the object is a Preferences, otherwise false.
 */
export const isPreferences = (obj: unknown): obj is Preferences => {
  let isPrefContainer;
  if (typeof obj !== 'object' || obj === null) {
    isPrefContainer = false;
  } else {
    const requiredKeys: Array<keyof Preferences> = [
      'result_sort',
      'results_per_page',
      'graph_layout',
      'path_show_count',
      'evidence_sort',
      'evidence_per_page',
    ];

    isPrefContainer = requiredKeys.every(key => key in obj && isPrefObject((obj as unknown as Record<string, unknown>)[key])) && Object.values(obj).every(isPrefObject);
  }
  if(!isPrefContainer)
    console.warn(`The following object does not match the typing for a PreferencesContainer:`, obj);

  return isPrefContainer;
};

/**
 * Type guard to check if an object is a PrefObject.
 *
 * @param obj - The object to check.
 * @returns {boolean} True if the object is a PrefObject, otherwise false.
 */
const isPrefObject = (obj: unknown): obj is PrefObject => {
  const isAPrefObject =
    (
      typeof obj === 'object' &&
      obj !== null &&
      ('pref_value' in obj) &&
      (typeof obj.pref_value === 'string' || typeof obj.pref_value === 'number')
    );
  if(!isAPrefObject)
    console.warn(`The following object does not match the typing for PrefObject:`, obj);

  return isAPrefObject;
};

/**
 * Generates a formatted login URL with the current pathname encoded.
 *
 * @param {RouterLocation | Location} location - Optional location object from React Router or browser. If not provided, uses window.location.
 * @returns {string} The formatted login URL.
 */
export const getFormattedLoginURL = (location?: RouterLocation | Location): string => {
  const currentLocation = location || window.location;
  const pathname = getFullPathname(currentLocation as Location);
  let url = `/login?path=${encodeURIComponent(pathname)}`;
  return url;
}