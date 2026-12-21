import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAutocomplete } from '@/features/Query/hooks/customQueryHooks';
import { AutocompleteConfig, AutocompleteItem } from '@/features/Query/types/querySubmission';

const { getAutocompleteTerms } = vi.hoisted(() => ({ getAutocompleteTerms: vi.fn() }));
vi.mock('@/features/Query/utils/autocompleteFunctions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/Query/utils/autocompleteFunctions')>()),
  getAutocompleteTerms,
}));

const ENDPOINT = 'https://example.test/lookup';
const DEBOUNCE_MS = 750;

const makeConfig = (): AutocompleteConfig => ({
  functions: { annotate: vi.fn(), format: vi.fn() } as unknown as AutocompleteConfig['functions'],
  limitTypes: [],
  limitPrefixes: [],
});

const items: AutocompleteItem[] = [
  { id: 'UBERON:0000310', label: 'Breast', isExact: true, score: 1, types: ['biolink:AnatomicalEntity'] },
];

const setup = (config = makeConfig()) =>
  renderHook(({ config }) => useAutocomplete(config, ENDPOINT), { initialProps: { config } });

type Hook = ReturnType<typeof setup>['result'];

/** Types text, lets the debounce fire, and flushes the fetch promise chain. */
const query = async (result: Hook, text: string) => {
  await act(async () => {
    result.current.delayedQuery(text);
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
  });
};

describe('useAutocomplete', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    getAutocompleteTerms.mockReset();
    getAutocompleteTerms.mockResolvedValue(items);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('trimming', () => {
    it.each([
      ['leading', '  breast'],
      ['trailing', 'breast  '],
      ['surrounding', '\t breast \n'],
    ])('strips %s whitespace before fetching', async (_label, text) => {
      const config = makeConfig();
      const { result } = setup(config);

      await query(result, text);

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(1);
      expect(getAutocompleteTerms).toHaveBeenCalledWith('breast', config, ENDPOINT);
      expect(result.current.autocompleteItems).toEqual(items);
    });

    it('keeps internal whitespace', async () => {
      const config = makeConfig();
      const { result } = setup(config);

      await query(result, ' breast  cancer ');

      expect(getAutocompleteTerms).toHaveBeenCalledWith('breast  cancer', config, ENDPOINT);
    });

    it.each([
      ['whitespace only', '    '],
      ['one character padded with spaces', '  b  '],
      ['a space and one character', ' b'],
    ])('applies the 2-character minimum to the trimmed text (%s)', async (_label, text) => {
      const { result } = setup();

      await query(result, text);

      expect(getAutocompleteTerms).not.toHaveBeenCalled();
      expect(result.current.autocompleteItems).toBeNull();
      expect(result.current.loadingAutocomplete).toBe(false);
    });

    it('clears existing suggestions when the trimmed text drops below the minimum', async () => {
      const { result } = setup();

      await query(result, 'breast');
      expect(result.current.autocompleteItems).toEqual(items);

      await query(result, ' b ');
      expect(result.current.autocompleteItems).toBeNull();
    });
  });

  describe('skipping repeated queries', () => {
    it('does not refetch when only surrounding whitespace changed', async () => {
      const { result } = setup();

      await query(result, 'breast');
      await query(result, 'breast ');
      await query(result, ' breast');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(1);
      expect(result.current.autocompleteItems).toEqual(items);
      expect(result.current.loadingAutocomplete).toBe(false);
    });

    it('reveals the hidden list again when a repeated query is skipped', async () => {
      const { result } = setup();

      await query(result, 'breast');
      act(() => result.current.setAutocompleteVisibility(false));
      expect(result.current.autocompleteVisibility).toBe(false);

      await query(result, 'breast ');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(1);
      expect(result.current.autocompleteVisibility).toBe(true);
    });

    it('does not start a second request while the same query is in flight', async () => {
      let resolve: (value: AutocompleteItem[]) => void = () => {};
      getAutocompleteTerms.mockReturnValue(new Promise<AutocompleteItem[]>((r) => { resolve = r; }));
      const { result } = setup();

      await query(result, 'breast');
      await query(result, 'breast ');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(1);
      expect(result.current.loadingAutocomplete).toBe(true);

      await act(async () => { resolve(items); });

      expect(result.current.autocompleteItems).toEqual(items);
      expect(result.current.loadingAutocomplete).toBe(false);
    });

    it('fetches again when the trimmed text changes', async () => {
      const config = makeConfig();
      const { result } = setup(config);

      await query(result, 'breast');
      await query(result, 'breast c');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(2);
      expect(getAutocompleteTerms).toHaveBeenLastCalledWith('breast c', config, ENDPOINT);
    });

    it('fetches the same text again when the config changes', async () => {
      const { result, rerender } = setup();

      await query(result, 'breast');
      const nextConfig = makeConfig();
      rerender({ config: nextConfig });
      await query(result, 'breast');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(2);
      expect(getAutocompleteTerms).toHaveBeenLastCalledWith('breast', nextConfig, ENDPOINT);
    });

    it('fetches the same text again after the suggestions were cleared', async () => {
      const { result } = setup();

      await query(result, 'breast');
      act(() => result.current.clearAutocompleteItems());
      expect(result.current.autocompleteItems).toBeNull();

      await query(result, 'breast');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(2);
      expect(result.current.autocompleteItems).toEqual(items);
    });

    it('fetches the same text again after input dropped below the minimum', async () => {
      const { result } = setup();

      await query(result, 'breast');
      await query(result, 'b');
      await query(result, 'breast');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(2);
      expect(result.current.autocompleteItems).toEqual(items);
    });

    it('retries the same text after a failed fetch', async () => {
      getAutocompleteTerms.mockRejectedValueOnce(new Error('network'));
      const { result } = setup();

      await query(result, 'breast');
      expect(result.current.autocompleteItems).toBeNull();
      expect(result.current.loadingAutocomplete).toBe(false);

      await query(result, 'breast');

      expect(getAutocompleteTerms).toHaveBeenCalledTimes(2);
      expect(result.current.autocompleteItems).toEqual(items);
    });
  });

  describe('pending query', () => {
    it('is pending from the call until the debounce fires', async () => {
      const { result } = setup();
      expect(result.current.isQueryPending).toBe(false);

      act(() => result.current.delayedQuery('breast'));
      expect(result.current.isQueryPending).toBe(true);

      await act(async () => { await vi.advanceTimersByTimeAsync(DEBOUNCE_MS); });
      expect(result.current.isQueryPending).toBe(false);
    });

    it('stops pending when a repeated query is skipped', async () => {
      const { result } = setup();
      await query(result, 'breast');

      act(() => result.current.delayedQuery('breast '));
      expect(result.current.isQueryPending).toBe(true);

      await act(async () => { await vi.advanceTimersByTimeAsync(DEBOUNCE_MS); });
      expect(getAutocompleteTerms).toHaveBeenCalledTimes(1);
      expect(result.current.isQueryPending).toBe(false);
    });

    it('stops pending when suggestions are cleared', () => {
      const { result } = setup();

      act(() => result.current.delayedQuery('breast'));
      act(() => result.current.clearAutocompleteItems());

      expect(result.current.isQueryPending).toBe(false);
    });
  });
});
