import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  readStoredSummary,
  subscribeToStoredSummary,
  writeStoredSummary,
} from '@/features/ResultItem/utils/resultSummaryStorage';

describe('resultSummaryStorage', () => {
  beforeEach(() => localStorage.clear());

  it('returns null when nothing is saved for the result', () => {
    expect(readStoredSummary('r1')).toBeNull();
  });

  it('round-trips a summary with its reasoning and date', () => {
    const summary = { html: '<strong>Overview.</strong> Text', reasoning: 'Because.', generatedAt: 1764700000000 };
    writeStoredSummary('r1', summary);
    expect(readStoredSummary('r1')).toEqual(summary);
    expect(readStoredSummary('r2')).toBeNull();
  });

  it('reads an entry saved as bare HTML, before reasoning and dates were kept', () => {
    localStorage.setItem('resultSummary_r1', '<strong>Old</strong> summary');
    expect(readStoredSummary('r1')).toEqual({ html: '<strong>Old</strong> summary', reasoning: '', generatedAt: null });
  });

  it('replaces an earlier summary for the same result', () => {
    writeStoredSummary('r1', { html: 'First', reasoning: '', generatedAt: 1 });
    writeStoredSummary('r1', { html: 'Second', reasoning: '', generatedAt: 2 });
    expect(readStoredSummary('r1')?.html).toBe('Second');
  });

  it('tells subscribers of a result when a summary is saved for it, until they unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToStoredSummary('r1', listener);
    const summary = { html: 'Text', reasoning: '', generatedAt: 1 };

    writeStoredSummary('r2', summary);
    expect(listener).not.toHaveBeenCalled();

    writeStoredSummary('r1', summary);
    expect(listener).toHaveBeenCalledExactlyOnceWith(summary);

    unsubscribe();
    writeStoredSummary('r1', summary);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
