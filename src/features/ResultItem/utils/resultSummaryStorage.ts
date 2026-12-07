/** A finished summary as it is kept between visits. */
export interface StoredSummary {
  /** The summary itself, as formatted HTML. */
  html: string;
  /** The model's reasoning, as formatted HTML; empty when none was streamed. */
  reasoning: string;
  /** When the summary finished generating (ms since epoch); null for entries saved before this was recorded. */
  generatedAt: number | null;
}

type StoredSummaryListener = (summary: StoredSummary) => void;

const createStorageKey = (resultId: string): string => `resultSummary_${resultId}`;

const isStoredSummary = (value: unknown): value is StoredSummary =>
  typeof value === 'object' && value !== null && typeof (value as StoredSummary).html === 'string';

// A result can be on screen more than once (its row and its detail view), each reading the
// store only when it mounts, so a save is announced to whoever else is showing that result.
const listeners = new Map<string, Set<StoredSummaryListener>>();

/**
 * Reads the saved summary for a result.
 * @param {string} resultId The result the summary belongs to
 * @returns {StoredSummary | null} The saved summary, or null when there is none
 */
export const readStoredSummary = (resultId: string): StoredSummary | null => {
  const raw = localStorage.getItem(createStorageKey(resultId));
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (isStoredSummary(parsed)) {
      return {
        html: parsed.html,
        reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
        generatedAt: typeof parsed.generatedAt === 'number' ? parsed.generatedAt : null,
      };
    }
  } catch {
    // Not JSON: an entry from before summaries were stored with their metadata.
  }

  // Older entries are the bare summary HTML.
  return { html: raw, reasoning: '', generatedAt: null };
};

/**
 * Saves a finished summary for a result, replacing any earlier one, and tells its subscribers.
 * @param {string} resultId The result the summary belongs to
 * @param {StoredSummary} summary The summary to save
 */
export const writeStoredSummary = (resultId: string, summary: StoredSummary): void => {
  try {
    localStorage.setItem(createStorageKey(resultId), JSON.stringify(summary));
  } catch (error) {
    // A full or unavailable store only costs the cache; the summary is still on screen.
    console.warn('Could not save the result summary:', error);
  }
  listeners.get(resultId)?.forEach(listener => listener(summary));
};

/**
 * Listens for summaries saved for a result during this visit.
 * @param {string} resultId The result to listen for
 * @param {StoredSummaryListener} listener Called with each summary saved for it
 * @returns {() => void} Stops listening
 */
export const subscribeToStoredSummary = (resultId: string, listener: StoredSummaryListener): (() => void) => {
  const resultListeners = listeners.get(resultId) ?? new Set<StoredSummaryListener>();
  listeners.set(resultId, resultListeners);
  resultListeners.add(listener);

  return () => {
    resultListeners.delete(listener);
    if (resultListeners.size === 0 && listeners.get(resultId) === resultListeners) listeners.delete(resultId);
  };
};
