import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, ReactNode } from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import userReducer from '@/features/UserAuth/slices/userSlice';
import { useStreamingSummaryState, useSummaryEndpoint } from '@/features/ResultItem/hooks/resultSummaryHooks';
import { createStreamingRequest } from '@/features/Core/utils/httpUtils';
import { readStoredSummary, writeStoredSummary } from '@/features/ResultItem/utils/resultSummaryStorage';
import { makeTestNode, makeTestResult, makeTestResultSet } from '@/features/ResultList/utils/resultTestFixtures';
import { Result, ResultSet } from '@/features/ResultList/types/results';
import type { Config, Preferences } from '@/features/UserAuth/types/user';

vi.mock('@/features/Core/utils/httpUtils', async importOriginal => ({
  ...await importOriginal<typeof import('@/features/Core/utils/httpUtils')>(),
  createStreamingRequest: vi.fn(),
  logHTTPError: vi.fn(),
}));

vi.mock('@/features/ResultItem/utils/resultSummaryFunctions', async importOriginal => ({
  ...await importOriginal<typeof import('@/features/ResultItem/utils/resultSummaryFunctions')>(),
  resultToSummarySpec: vi.fn(() => ({})),
}));

const mockedRequest = vi.mocked(createStreamingRequest);
const encoder = new TextEncoder();

/** A response body the test feeds by hand, one SSE event at a time. */
const makeStream = () => {
  let waiting: ((chunk: { done: boolean; value?: Uint8Array }) => void) | null = null;
  const queued: { done: boolean; value?: Uint8Array }[] = [];
  const deliver = (chunk: { done: boolean; value?: Uint8Array }) => {
    if (waiting) {
      waiting(chunk);
      waiting = null;
    } else {
      queued.push(chunk);
    }
  };
  const cancel = vi.fn(() => {
    deliver({ done: true });
    return Promise.resolve();
  });
  const reader = {
    read: () => new Promise<{ done: boolean; value?: Uint8Array }>(resolve => {
      const next = queued.shift();
      if (next) resolve(next);
      else waiting = resolve;
    }),
    cancel,
  };

  return {
    response: { ok: true, body: { getReader: () => reader } } as unknown as Response,
    cancel,
    send: (payload: unknown) => deliver({ done: false, value: encoder.encode(`data: ${JSON.stringify(payload)}\n`) }),
    close: () => deliver({ done: true }),
  };
};

const message = (text: string) => ({ event: { type: 'message', output_text: text } });
const reasoning = (text: string) => ({ event: { type: 'reasoning', output_text: text } });
const SAVED = { html: 'Saved summary', reasoning: 'Saved reasoning', generatedAt: 1764700000000 };
const ENDPOINT = '/api/v1/summarizer/result';

const resultSet: ResultSet = makeTestResultSet({}, { n1: makeTestNode('n1', 'Metformin'), n2: makeTestNode('n2', 'Diabetes') });
const r1 = makeTestResult('r1');
const r2 = makeTestResult('r2');

const renderSummaryHook = (
  initial: { result: Result; resultSet: ResultSet | null; endpoint: string | null } = { result: r1, resultSet, endpoint: ENDPOINT },
) =>
  renderHook(props => useStreamingSummaryState(props), { initialProps: initial });

/** Starts a stream through `start` and waits for the request to be on its way. */
const startStream = async (start: () => void) => {
  const stream = makeStream();
  mockedRequest.mockResolvedValueOnce(stream.response);
  const callsBefore = mockedRequest.mock.calls.length;
  act(start);
  await waitFor(() => expect(mockedRequest).toHaveBeenCalledTimes(callsBefore + 1));
  return stream;
};

describe('useStreamingSummaryState', () => {
  beforeEach(() => {
    localStorage.clear();
    mockedRequest.mockReset();
  });

  it('starts from the saved summary and does not ask for another', () => {
    writeStoredSummary('r1', SAVED);
    const { result } = renderSummaryHook();

    act(() => result.current.generate());

    expect(mockedRequest).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ html: 'Saved summary', reasoning: 'Saved reasoning', generatedAt: SAVED.generatedAt, hasCached: true });
    expect(result.current.diseaseName).toBe('Diabetes');
  });

  it('streams a summary, then saves it', async () => {
    const { result } = renderSummaryHook();
    const stream = await startStream(() => result.current.generate());
    expect(mockedRequest.mock.calls[0][0]).toBe(ENDPOINT);
    expect(result.current.isStreaming).toBe(true);

    await act(async () => stream.send(reasoning('Weighing trials')));
    await act(async () => stream.send(message('Partial')));
    expect(result.current).toMatchObject({ html: 'Partial', reasoning: 'Weighing trials', hasCached: false, generatedAt: null });

    await act(async () => {
      stream.send(message('Finished summary'));
      stream.send({ complete: true });
    });
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current).toMatchObject({ html: 'Finished summary', reasoning: 'Weighing trials', hasCached: true, isError: false });
    expect(result.current.generatedAt).toEqual(expect.any(Number));
    expect(readStoredSummary('r1')?.html).toBe('Finished summary');
    // The body is released even though the server had not closed it.
    expect(stream.cancel).toHaveBeenCalled();
  });

  it('keeps what arrived when the stream reports an error, and saves nothing', async () => {
    const { result } = renderSummaryHook();
    const stream = await startStream(() => result.current.generate());

    await act(async () => {
      stream.send(message('Partial'));
      stream.send({ error: 'boom' });
      stream.close();
    });
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current).toMatchObject({ html: 'Partial', isError: true, hasCached: false });
    expect(readStoredSummary('r1')).toBeNull();
  });

  it('reports an error when the request fails', async () => {
    mockedRequest.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderSummaryHook();

    act(() => result.current.generate());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isStreaming).toBe(false);
  });

  it('reports an error when there is no result set to summarize from', () => {
    const { result } = renderSummaryHook({ result: r1, resultSet: null, endpoint: ENDPOINT });

    act(() => result.current.generate());

    expect(mockedRequest).not.toHaveBeenCalled();
    expect(result.current.isError).toBe(true);
  });

  it('reports an error without a request when no summary endpoint is configured', () => {
    const { result } = renderSummaryHook({ result: r1, resultSet, endpoint: null });

    act(() => result.current.generate());

    expect(mockedRequest).not.toHaveBeenCalled();
    expect(result.current.isError).toBe(true);
  });

  it('keeps the saved summary when regenerating fails, and puts it back on show on request', async () => {
    writeStoredSummary('r1', SAVED);
    const { result } = renderSummaryHook();
    const stream = await startStream(() => result.current.regenerate());

    await act(async () => {
      stream.send(message('New partial'));
      stream.send({ error: 'boom' });
      stream.close();
    });
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current).toMatchObject({ html: 'New partial', isError: true, hasCached: true });
    expect(readStoredSummary('r1')).toEqual(SAVED);

    act(() => result.current.generate());
    expect(result.current).toMatchObject({ html: 'Saved summary', isError: false, generatedAt: SAVED.generatedAt });
    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });

  it('replaces the saved summary once regenerating finishes', async () => {
    writeStoredSummary('r1', SAVED);
    const { result } = renderSummaryHook();
    const stream = await startStream(() => result.current.regenerate());
    // The old text makes way for the new run rather than sitting under its progress.
    expect(result.current).toMatchObject({ html: '', isStreaming: true });

    await act(async () => {
      stream.send(message('Newer summary'));
      stream.send({ complete: true });
    });
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current.html).toBe('Newer summary');
    expect(readStoredSummary('r1')?.html).toBe('Newer summary');
  });

  it('cancels a stream without saving, keeping an earlier saved summary', async () => {
    writeStoredSummary('r1', SAVED);
    const { result } = renderSummaryHook();
    const stream = await startStream(() => result.current.regenerate());
    await act(async () => stream.send(message('Partial')));

    await act(async () => result.current.cancelStream());

    expect(stream.cancel).toHaveBeenCalled();
    expect(result.current).toMatchObject({ html: 'Saved summary', isStreaming: false, isError: false });
    expect(readStoredSummary('r1')).toEqual(SAVED);
  });

  it('does not re-render when asked to cancel with nothing streaming', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useStreamingSummaryState({ result: r1, resultSet, endpoint: ENDPOINT });
    });
    const rendersBefore = renders;

    act(() => result.current.cancelStream());

    expect(renders).toBe(rendersBefore);
  });

  it('drops a stream and moves to the saved summary of the next result it is handed', async () => {
    writeStoredSummary('r2', SAVED);
    const { result, rerender } = renderSummaryHook();
    const stream = await startStream(() => result.current.generate());
    await act(async () => stream.send(message('For r1')));

    rerender({ result: r2, resultSet, endpoint: ENDPOINT });

    expect(stream.cancel).toHaveBeenCalled();
    expect(result.current).toMatchObject({ html: 'Saved summary', isStreaming: false, hasCached: true });
    expect(readStoredSummary('r1')).toBeNull();
  });

  it('picks up a summary finished by another view of the same result', async () => {
    const first = renderSummaryHook();
    const second = renderSummaryHook();
    const stream = await startStream(() => first.result.current.generate());

    await act(async () => {
      stream.send(message('Shared summary'));
      stream.send({ complete: true });
    });
    await waitFor(() => expect(first.result.current.isStreaming).toBe(false));

    expect(second.result.current).toMatchObject({ html: 'Shared summary', hasCached: true });
  });

  it('aborts its stream when unmounted', async () => {
    const { result, unmount } = renderSummaryHook();
    const stream = await startStream(() => result.current.generate());

    unmount();

    expect(stream.cancel).toHaveBeenCalled();
    expect(mockedRequest.mock.calls[0][2]?.aborted).toBe(true);
  });
});

const makeConfig = (overrides: Partial<Config> = {}): Config => ({
  cached_queries: [],
  gaID: '',
  include_hashed_parameters: false,
  include_lookup: false,
  include_pathfinder: false,
  include_projects: false,
  include_query_status_polling: false,
  include_summarization: true,
  name_resolver: { endpoint: '' },
  social_providers: {},
  show_novelty_boost: false,
  ...overrides,
});

const makeWrapper = (config: Config | null) => {
  const store = configureStore({
    reducer: { user: userReducer },
    preloadedState: { user: { currentUser: null, currentPrefs: {} as Preferences, currentConfig: config } },
  });
  return ({ children }: { children: ReactNode }) => createElement(Provider, { store, children });
};

describe('useSummaryEndpoint', () => {
  it('returns the summary route advertised by the config', () => {
    const config = makeConfig({ summarizer: { endpoint: ENDPOINT } });
    const { result } = renderHook(() => useSummaryEndpoint(), { wrapper: makeWrapper(config) });
    expect(result.current).toBe(ENDPOINT);
  });

  it.each([
    ['config has not loaded', null],
    ['config has no summarizer entry', makeConfig()],
  ])('returns null when %s', (_label, config) => {
    const { result } = renderHook(() => useSummaryEndpoint(), { wrapper: makeWrapper(config) });
    expect(result.current).toBeNull();
  });
});
