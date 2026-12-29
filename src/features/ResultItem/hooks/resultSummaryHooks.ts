import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Result, ResultNode, ResultSet } from "@/features/ResultList/types/results";
import { formatSummaryText, isResultSummaryEnabled, isSummaryEndpointMissing, resultToSummarySpec } from "@/features/ResultItem/utils/resultSummaryFunctions";
import { currentConfig } from "@/features/UserAuth/slices/userSlice";
import { useResultListContext } from "@/features/ResultList/context/ResultListContext";
import { readStoredSummary, StoredSummary, subscribeToStoredSummary, writeStoredSummary } from "@/features/ResultItem/utils/resultSummaryStorage";
import { getNodeById } from "@/features/ResultList/slices/resultsSlice";
import { createStreamingRequest, logHTTPError } from "@/features/Core/utils/httpUtils";

/** The distinct pieces the summarizer streams back, kept apart so a late chunk of one cannot clobber another. */
interface StreamParts {
  message: string;
  reasoning: string;
}

const EMPTY_PARTS: StreamParts = { message: '', reasoning: '' };

/** What one decoded `data:` line did to the stream. */
interface StreamEventResult {
  parts: StreamParts;
  complete: boolean;
  failed: boolean;
}

/**
 * Applies one decoded SSE payload to the accumulated stream pieces.
 * @param {StreamParts} parts The pieces accumulated so far
 * @param {Record<string, unknown>} payload One parsed `data:` line
 * @returns {StreamEventResult} Updated pieces, plus completion and failure signals
 */
const applyStreamEvent = (
  parts: StreamParts,
  payload: Record<string, unknown>,
): StreamEventResult => {
  if (payload.complete === true)
    return { parts, complete: true, failed: false };

  if (payload.error)
    return { parts, complete: false, failed: true };

  const event = payload.event as { type?: string; output_text?: string } | undefined;
  if (!event?.type)
    return { parts, complete: false, failed: false };

  switch (event.type) {
    case 'message':
      return { parts: { ...parts, message: formatSummaryText(event.output_text ?? '') }, complete: false, failed: false };
    case 'reasoning':
      return { parts: { ...parts, reasoning: formatSummaryText(event.output_text ?? '') }, complete: false, failed: false };
    default:
      return { parts, complete: false, failed: false };
  }
};

/**
 * Consumes an SSE body, reporting each update as it is decoded.
 * @param {ReadableStreamDefaultReader<Uint8Array>} reader Reader over the response body
 * @param {(result: StreamEventResult) => void} onEvent Called once per decoded event
 * @returns {Promise<StreamParts>} The pieces accumulated by the time the stream ended
 */
const readSummaryStream = async (
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onEvent: (result: StreamEventResult) => void,
): Promise<StreamParts> => {
  const decoder = new TextDecoder('utf-8');
  let accumulated = EMPTY_PARTS;
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) return accumulated;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    // A chunk can end mid-line, so the remainder waits for the next read.
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;

      let applied: StreamEventResult;
      try {
        applied = applyStreamEvent(accumulated, JSON.parse(line.slice(6)));
      } catch (parseError) {
        console.warn('Failed to parse summary event:', line, parseError);
        continue;
      }

      accumulated = applied.parts;
      onEvent(applied);
      if (applied.complete) return accumulated;
    }
  }
};

/**
 * Opens the summary stream and hands back a reader over its body.
 * @param {string} endpoint URL of the summary route
 * @param {string} body Serialized summary payload
 * @param {AbortSignal} signal Signal used to cancel the request
 * @returns {Promise<ReadableStreamDefaultReader<Uint8Array>>} Reader over the SSE body
 */
const openSummaryStream = async (
  endpoint: string,
  body: string,
  signal: AbortSignal,
): Promise<ReadableStreamDefaultReader<Uint8Array>> => {
  const response = await createStreamingRequest(endpoint, body, signal);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  if (!response.body) throw new Error('No response body received');
  return response.body.getReader();
};

/**
 * Serializes the summary request for one result.
 * @param {ResultSet} resultSet The result set the result belongs to
 * @param {Result} result The result to summarize
 * @param {ResultNode | undefined} diseaseNode The disease the result is summarized against
 * @returns {string} The request body
 */
const buildSummaryBody = (resultSet: ResultSet, result: Result, diseaseNode: ResultNode | undefined): string =>
  JSON.stringify(resultToSummarySpec(
    resultSet,
    result,
    diseaseNode?.id ?? '',
    diseaseNode?.names[0] ?? '',
    diseaseNode?.descriptions[0] ?? '',
  ));

interface StreamingSummaryOptions {
  resultSet: ResultSet | null | undefined;
  result: Result;
  /** URL of the summary route; null when the backend advertises none. */
  endpoint: string | null;
}

export interface StreamingSummary {
  /** The summary to show: the text of a run that is streaming or has failed, otherwise the saved one. */
  html: string;
  /** The model's reasoning for the summary on show. */
  reasoning: string;
  /** When the summary on show finished generating; null while streaming or when unknown. */
  generatedAt: number | null;
  /** Name of the disease the result is summarized against. */
  diseaseName: string;
  /** A finished summary is saved for this result. */
  hasCached: boolean;
  isStreaming: boolean;
  isError: boolean;
  /**
   * Starts a summary unless one is already saved or on its way. With one saved, it puts that
   * back on show in place of a run that failed.
   */
  generate: () => void;
  /** Starts a new summary; it replaces the saved one only once it has finished. */
  regenerate: () => void;
  cancelStream: () => void;
}

/** One result's summary session; `resultId` ties it to the result it was started for. */
interface SummarySession {
  resultId: string;
  parts: StreamParts;
  stored: StoredSummary | null;
  isStreaming: boolean;
  isError: boolean;
}

const createSession = (resultId: string): SummarySession => ({
  resultId,
  parts: EMPTY_PARTS,
  stored: readStoredSummary(resultId),
  isStreaming: false,
  isError: false,
});

/**
 * What a session has to show. A run that is streaming or has failed is on show, so a failed
 * run keeps what had arrived on screen; the saved summary returns once that run is dismissed
 * or replaced.
 * @param {SummarySession} session The session to describe
 * @returns The summary on show and the state of the session behind it
 */
const getSummaryOnShow = (session: SummarySession): Pick<StreamingSummary, 'html' | 'reasoning' | 'generatedAt' | 'hasCached' | 'isStreaming' | 'isError'> => {
  const isRunOnShow = session.isStreaming || session.isError;
  return {
    html: isRunOnShow ? session.parts.message : session.stored?.html ?? '',
    reasoning: isRunOnShow ? session.parts.reasoning : session.stored?.reasoning ?? '',
    generatedAt: isRunOnShow ? null : session.stored?.generatedAt ?? null,
    hasCached: !!session.stored,
    isStreaming: session.isStreaming,
    isError: session.isError,
  };
};

/**
 * Runs one summary request to its end.
 * @param {string} endpoint URL of the summary route
 * @param {string} body Serialized summary payload
 * @param {AbortController} controller Cancels the request; an aborted run reports and returns nothing
 * @param {(parts: StreamParts, failed: boolean) => void} onUpdate Called with the pieces after each event
 * @returns {Promise<StreamParts | null>} The finished pieces, or null when the run was cancelled
 */
const runSummaryStream = async (
  endpoint: string,
  body: string,
  controller: AbortController,
  onUpdate: (parts: StreamParts, failed: boolean) => void,
): Promise<StreamParts | null> => {
  const reader = await openSummaryStream(endpoint, body, controller.signal);
  const cancelReader = () => {
    reader.cancel().catch(() => { /* already closed */ });
  };
  // Cancelling the reader as well ends a read that is already waiting on the network.
  controller.signal.addEventListener('abort', cancelReader, { once: true });

  try {
    const accumulated = await readSummaryStream(reader, applied => {
      if (!controller.signal.aborted) onUpdate(applied.parts, applied.failed);
    });

    // A cancelled read still resolves, with whatever had arrived; that is not a finished summary.
    return controller.signal.aborted ? null : accumulated;
  } finally {
    controller.signal.removeEventListener('abort', cancelReader);
    // Reading stops at the `complete` event, which can come before the server closes the body.
    cancelReader();
  }
};

/**
 * Streams an LLM summary for a single result, caching the finished summary in
 * localStorage so reopening it does not pay for the same answer twice.
 * @param {StreamingSummaryOptions} options The result to summarize, the result set it belongs to, and the summary route
 * @returns {StreamingSummary} The summary on show plus the controls for it
 */
export const useStreamingSummaryState = ({ resultSet, result, endpoint }: StreamingSummaryOptions): StreamingSummary => {
  const resultId = result.id;
  const [session, setSession] = useState<SummarySession>(() => createSession(resultId));
  const abortControllerRef = useRef<AbortController | null>(null);

  // The same instance can be handed a different result (stepping between results in the
  // detail view), so the session restarts from that result's saved summary.
  if (session.resultId !== resultId) setSession(createSession(resultId));

  const abortStream = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  // A stream belongs to the result it was started for, and to a mounted component.
  useEffect(() => abortStream, [resultId, abortStream]);

  // Another view of the same result (its row, its detail view) can finish a summary too.
  useEffect(() => subscribeToStoredSummary(resultId, stored => {
    setSession(prev => (prev.resultId === resultId ? { ...prev, stored } : prev));
  }), [resultId]);

  const cancelStream = useCallback(() => {
    abortStream();
    // Returning the same session when nothing is streaming keeps this from re-rendering; every
    // mounted modal calls it on Escape.
    setSession(prev => (prev.isStreaming ? { ...prev, parts: EMPTY_PARTS, isStreaming: false } : prev));
  }, [abortStream]);

  const diseaseNode = useMemo(() => getNodeById(resultSet ?? null, result.object), [resultSet, result.object]);

  const startStream = useCallback(async () => {
    if (!resultSet || !endpoint) {
      // Nothing to summarize from, or nowhere to send it; say so rather than leave an empty summary on show.
      setSession(prev => (prev.resultId === resultId ? { ...prev, isError: true } : prev));
      return;
    }

    abortStream();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    // Updates are dropped once this run is cancelled or the instance has moved to another result.
    const update = (patch: Partial<SummarySession>) => setSession(prev => (
      controller.signal.aborted || prev.resultId !== resultId ? prev : { ...prev, ...patch }
    ));

    update({ parts: EMPTY_PARTS, isStreaming: true, isError: false });

    try {
      const body = buildSummaryBody(resultSet, result, diseaseNode);
      // A stream that reports an error can still close normally, with only part of the answer.
      let hasFailed = false;
      const finished = await runSummaryStream(endpoint, body, controller, (parts, failed) => {
        hasFailed ||= failed;
        update(failed ? { parts, isError: true } : { parts });
      });

      if (finished?.message && !hasFailed) {
        // Subscribers, this instance among them, pick the saved summary up from the store.
        writeStoredSummary(resultId, { html: finished.message, reasoning: finished.reasoning, generatedAt: Date.now() });
      } else if (finished) {
        // The stream ended without an answer.
        update({ isError: true });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      logHTTPError(error, 'Result summary stream');
      update({ isError: true });
    } finally {
      update({ isStreaming: false });
      if (abortControllerRef.current === controller) abortControllerRef.current = null;
    }
  }, [resultSet, result, resultId, endpoint, diseaseNode, abortStream]);

  const generate = useCallback(() => {
    if (session.isStreaming) return;
    if (session.stored) {
      if (session.isError) setSession(prev => ({ ...prev, parts: EMPTY_PARTS, isError: false }));
      return;
    }
    void startStream();
  }, [session.stored, session.isStreaming, session.isError, startStream]);

  // The saved summary is left alone until the new one finishes, so a failed or cancelled
  // run costs nothing.
  const regenerate = useCallback(() => {
    void startStream();
  }, [startStream]);

  return {
    ...getSummaryOnShow(session),
    diseaseName: diseaseNode?.names[0] ?? '',
    generate,
    regenerate,
    cancelStream,
  };
};

/** Every result row runs the hook below, so the warning is limited to once per page load. */
let hasWarnedEndpointMissing = false;

/**
 * Whether the per-result summary button should be offered for the query
 * currently shown in the result list.
 * @returns {boolean} True when summarization is enabled and supported
 */
export const useResultSummaryEnabled = (): boolean => {
  const { queryType } = useResultListContext();
  const config = useSelector(currentConfig);
  const isEndpointMissing = isSummaryEndpointMissing(config);

  useEffect(() => {
    if (!isEndpointMissing || hasWarnedEndpointMissing) return;
    hasWarnedEndpointMissing = true;
    console.warn(
      'Result summaries are enabled (include_summarization) but the backend config has no '
      + 'summarizer.endpoint, so the summary button is hidden.',
    );
  }, [isEndpointMissing]);

  return isResultSummaryEnabled(queryType, config);
};

/**
 * The summary route advertised by the backend config.
 * @returns {string | null} URL of the summary route, or null when none is configured
 */
export const useSummaryEndpoint = (): string | null => {
  const config = useSelector(currentConfig);
  return config?.summarizer?.endpoint ?? null;
};
