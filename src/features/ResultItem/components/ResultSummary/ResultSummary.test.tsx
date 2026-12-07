import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ResultSummary from '@/features/ResultItem/components/ResultSummary/ResultSummary';
import { StreamingSummary } from '@/features/ResultItem/hooks/resultSummaryHooks';

const makeSummary = (overrides: Partial<StreamingSummary> = {}): StreamingSummary => ({
  html: '',
  reasoning: '',
  generatedAt: null,
  diseaseName: 'Type 2 Diabetes',
  hasCached: false,
  isStreaming: false,
  isError: false,
  generate: vi.fn(),
  regenerate: vi.fn(),
  cancelStream: vi.fn(),
  ...overrides,
});

const renderSummary = (summary: StreamingSummary, variant: 'modal' | 'inline' = 'modal') =>
  render(<ResultSummary resultName="Metformin" summary={summary} variant={variant} />);

describe('ResultSummary', () => {
  it('names the result and disease, and marks the text as AI-generated', () => {
    renderSummary(makeSummary({ html: 'Summary text', hasCached: true }));
    expect(screen.getByText('Metformin')).toBeInTheDocument();
    expect(screen.getByText('Type 2 Diabetes')).toBeInTheDocument();
    expect(screen.getByText('AI-generated')).toBeInTheDocument();
    expect(screen.getByText('Summary text')).toBeInTheDocument();
  });

  it('shows progress and holds the controls back until the answer starts', () => {
    renderSummary(makeSummary({ isStreaming: true }));
    expect(screen.getByRole('status')).toHaveTextContent('Reviewing evidence…');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeDisabled();
  });

  it('reports that the summary is being written once text arrives', () => {
    renderSummary(makeSummary({ isStreaming: true, html: 'Partial' }));
    expect(screen.getByRole('status')).toHaveTextContent('Writing summary…');
  });

  it('keeps the reasoning behind a disclosure', () => {
    renderSummary(makeSummary({ html: 'Summary text', reasoning: 'Weighed the trials.', hasCached: true }));
    const toggle = screen.getByRole('button', { name: 'Show reasoning' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Hide reasoning' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('offers no reasoning disclosure when none was streamed', () => {
    renderSummary(makeSummary({ html: 'Summary text', hasCached: true }));
    expect(screen.queryByRole('button', { name: /reasoning/ })).not.toBeInTheDocument();
  });

  it('offers a retry when the summary fails, keeping what arrived', () => {
    const regenerate = vi.fn();
    renderSummary(makeSummary({ isError: true, html: 'Partial text', regenerate }));
    expect(screen.getByText(/could not be finished/)).toBeInTheDocument();
    expect(screen.getByText('Partial text')).toBeInTheDocument();
    // There is no finished summary to replace, so retrying is the only way forward.
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(regenerate).toHaveBeenCalledTimes(1);
  });

  it('regenerates on request', () => {
    const regenerate = vi.fn();
    renderSummary(makeSummary({ html: 'Summary text', hasCached: true, regenerate }));
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    expect(regenerate).toHaveBeenCalledTimes(1);
  });

  it('leaves the "Summary" heading to the surrounding tab when shown inline', () => {
    renderSummary(makeSummary({ html: 'Summary text', hasCached: true }), 'inline');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
