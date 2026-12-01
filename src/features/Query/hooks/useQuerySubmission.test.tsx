import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import userReducer from '@/features/UserAuth/slices/userSlice';
import { defaultPrefs } from '@/features/UserAuth/utils/userDefaults';
import { User } from '@/features/UserAuth/types/user';
import { useQuerySubmission } from '@/features/Query/hooks/customQueryHooks';
import { queryTypes } from '@/features/Query/utils/queryTypes';
import { AutocompleteItem, QueryItem } from '@/features/Query/types/querySubmission';

const { navigate, errorToast, unauthorizedErrorToast, trackEvent } = vi.hoisted(() => ({
  navigate: vi.fn(),
  errorToast: vi.fn(),
  unauthorizedErrorToast: vi.fn(),
  trackEvent: vi.fn(),
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));
vi.mock('@/features/Core/utils/toastMessages', () => ({ errorToast, unauthorizedErrorToast, unsupportedSmartQueryCategoryToast: vi.fn() }));
vi.mock('@/features/Analytics/utils/dataLayer', () => ({ trackEvent }));

const disease: AutocompleteItem = { id: 'MONDO:0005148', label: 'Type 2 Diabetes', isExact: true, score: 1, types: ['biolink:Disease'] };
const drug: AutocompleteItem = { id: 'CHEBI:1', label: 'Aspirin', isExact: true, score: 1, types: ['biolink:Drug'] };
const singleItem: QueryItem = { type: queryTypes[0], node: disease };

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const makeStore = (user?: User | null) => configureStore({
  reducer: { user: userReducer },
  preloadedState: { user: { currentUser: user, currentPrefs: defaultPrefs, currentConfig: null } },
});

const wrapperFor = (store: ReturnType<typeof makeStore>) => ({ children }: { children: ReactNode }) => (
  <Provider store={store}>
    <MemoryRouter>{children}</MemoryRouter>
  </Provider>
);

// A known logged-out visitor: no session check precedes the submission.
const wrapper = wrapperFor(makeStore(null));

const loggedInUser = { id: 'user-1', email: 'user@example.com' } as unknown as User;
const SESSION_NO_TOKEN = 0;
const SESSION_EXPIRED = 6;
const SESSION_VALID = 8;

/** Stubs fetch with a session status endpoint and a query endpoint, and returns the query POSTs it receives. */
const stubBackend = (sessionStatus: number, queryResponse: () => Response = () => jsonResponse({ status: 'complete', data: 'PK1' })) => {
  const queryBodies: Record<string, unknown>[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { body?: unknown }) => {
    if (url.endsWith('/session/status'))
      return jsonResponse({ status: sessionStatus, user: sessionStatus === SESSION_NO_TOKEN ? null : loggedInUser, session: null });
    queryBodies.push(JSON.parse(String(init?.body)));
    return queryResponse();
  }));
  return queryBodies;
};

describe('useQuerySubmission', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    navigate.mockReset();
    errorToast.mockReset();
    unauthorizedErrorToast.mockReset();
    trackEvent.mockReset();
  });

  it('navigates to the results page when a single query is accepted', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ status: 'complete', data: 'PK1' })));
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper });

    await act(() => result.current.submitQuery!(singleItem));

    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('PK1'));
    expect(errorToast).not.toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith('query_submitted', expect.objectContaining({ query_type: 'single' }));
  });

  it('clears the loading state and reports an error when the backend does not accept a single query', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ status: 'error' })));
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper });

    await act(() => result.current.submitQuery!(singleItem));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(navigate).not.toHaveBeenCalled();
    expect(errorToast).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith('query_submission_failed', expect.objectContaining({ query_type: 'single' }));
    expect(trackEvent).not.toHaveBeenCalledWith('query_submitted', expect.anything());
  });

  it.each([
    ['pathfinder', (hook: ReturnType<typeof useQuerySubmission>) => hook.submitPathfinderQuery!(disease, drug)],
    ['lookup', (hook: ReturnType<typeof useQuerySubmission>) => hook.submitLookupQuery!(disease, 'biolink:Drug')],
  ] as const)('resolves rather than rejecting when a %s submission fails, after reporting the error', async (type, submit) => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));
    const { result } = renderHook(() => useQuerySubmission(type), { wrapper });

    await act(async () => {
      await expect(submit(result.current)).resolves.toBeUndefined();
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(navigate).not.toHaveBeenCalled();
    expect(errorToast).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith('query_submission_failed', expect.objectContaining({ query_type: type, error_message: 'network down' }));
  });

  it('submits without checking the session or attaching a project when nobody is logged in', async () => {
    const queryBodies = stubBackend(SESSION_VALID);
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper });

    await act(() => result.current.submitQuery!(singleItem, '12'));

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(queryBodies).toEqual([expect.objectContaining({ curie: disease.id, pid: null })]);
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('PK1'));
    expect(trackEvent).toHaveBeenCalledWith('query_submitted', expect.objectContaining({ project_attached: 'false', logged_in: 'false' }));
  });

  it('submits with the project once a logged-in user\'s session is confirmed', async () => {
    const queryBodies = stubBackend(SESSION_VALID);
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper: wrapperFor(makeStore(loggedInUser)) });

    await act(() => result.current.submitQuery!(singleItem, '12'));

    expect(queryBodies).toEqual([expect.objectContaining({ pid: '12' })]);
    expect(trackEvent).toHaveBeenCalledWith('query_submitted', expect.objectContaining({ project_attached: 'true', logged_in: 'true' }));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('PK1'));
    expect(unauthorizedErrorToast).not.toHaveBeenCalled();
  });

  it.each([
    ['single', (hook: ReturnType<typeof useQuerySubmission>) => hook.submitQuery!(singleItem)],
    ['pathfinder', (hook: ReturnType<typeof useQuerySubmission>) => hook.submitPathfinderQuery!(disease, drug)],
    ['lookup', (hook: ReturnType<typeof useQuerySubmission>) => hook.submitLookupQuery!(disease, 'biolink:Drug')],
  ] as const)('does not submit a %s query when a logged-in user\'s session has expired, and logs them out', async (type, submit) => {
    const queryBodies = stubBackend(SESSION_EXPIRED);
    const store = makeStore(loggedInUser);
    const { result } = renderHook(() => useQuerySubmission(type), { wrapper: wrapperFor(store) });

    await act(() => submit(result.current));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(queryBodies).toEqual([]);
    expect(navigate).not.toHaveBeenCalled();
    expect(unauthorizedErrorToast).toHaveBeenCalledTimes(1);
    expect(errorToast).not.toHaveBeenCalled();
    expect(store.getState().user.currentUser).toBeNull();
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it('submits as the user, with the project, when the login state is still loading but the session is valid', async () => {
    const queryBodies = stubBackend(SESSION_VALID);
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper: wrapperFor(makeStore(undefined)) });

    await act(() => result.current.submitQuery!(singleItem, '12'));

    expect(queryBodies).toEqual([expect.objectContaining({ pid: '12' })]);
    expect(trackEvent).toHaveBeenCalledWith('query_submitted', expect.objectContaining({ project_attached: 'true', logged_in: 'true' }));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('PK1'));
  });

  it('submits without an account when the login state is still loading and there is no session', async () => {
    const queryBodies = stubBackend(SESSION_NO_TOKEN);
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper: wrapperFor(makeStore(undefined)) });

    await act(() => result.current.submitQuery!(singleItem, '12'));

    expect(queryBodies).toEqual([expect.objectContaining({ pid: null })]);
    expect(trackEvent).toHaveBeenCalledWith('query_submitted', expect.objectContaining({ project_attached: 'false', logged_in: 'false' }));
    expect(unauthorizedErrorToast).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('PK1'));
  });

  it('submits without an account on the next attempt after an expired session was reported', async () => {
    const queryBodies = stubBackend(SESSION_EXPIRED);
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper: wrapperFor(makeStore(loggedInUser)) });

    await act(() => result.current.submitQuery!(singleItem, '12'));
    await act(() => result.current.submitQuery!(singleItem, '12'));

    expect(queryBodies).toEqual([expect.objectContaining({ pid: null })]);
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining('PK1'));
  });

  it('does not submit when the session check itself fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({}, 500)));
    const store = makeStore(loggedInUser);
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper: wrapperFor(store) });

    await act(() => result.current.submitQuery!(singleItem));

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(errorToast).toHaveBeenCalledTimes(1);
    expect(store.getState().user.currentUser).toEqual(loggedInUser);
  });

  it('reports an expired login when the backend answers a submission with 401', async () => {
    stubBackend(SESSION_VALID, () => new Response('Log in to add a query to a project', { status: 401 }));
    const store = makeStore(loggedInUser);
    const { result } = renderHook(() => useQuerySubmission('pathfinder'), { wrapper: wrapperFor(store) });

    await act(() => result.current.submitPathfinderQuery!(disease, drug, undefined, '12'));

    expect(navigate).not.toHaveBeenCalled();
    expect(unauthorizedErrorToast).toHaveBeenCalledTimes(1);
    expect(store.getState().user.currentUser).toBeNull();
  });

  it('reports an ordinary failure, not an expired login, when a logged-out submission is answered with 401', async () => {
    stubBackend(SESSION_VALID, () => new Response('Invalid session status. Cannot service request.', { status: 401 }));
    const { result } = renderHook(() => useQuerySubmission('single'), { wrapper });

    await act(() => result.current.submitQuery!(singleItem));

    expect(navigate).not.toHaveBeenCalled();
    expect(errorToast).toHaveBeenCalledTimes(1);
    expect(unauthorizedErrorToast).not.toHaveBeenCalled();
  });
});
