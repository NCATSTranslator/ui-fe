import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_COPIED_DURATION = 2000;

interface UseCopyToClipboardReturn {
  /** True for a short while after a successful copy, for a "Copied" label. */
  isCopied: boolean;
  /** Copies the text; resolves to whether it reached the clipboard. */
  copy: (text: string) => Promise<boolean>;
}

/**
 * Copies text to the clipboard, reporting failure instead of throwing.
 * @param {number} copiedDuration How long `isCopied` stays true after a copy, in ms
 * @returns {UseCopyToClipboardReturn} The copy function and its recent-success flag
 */
export const useCopyToClipboard = (copiedDuration: number = DEFAULT_COPIED_DURATION): UseCopyToClipboardReturn => {
  const [isCopied, setIsCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const copy = useCallback(async (text: string): Promise<boolean> => {
    try {
      // Inside the try: `navigator.clipboard` is undefined outside secure contexts.
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.warn('Could not copy to the clipboard:', error);
      return false;
    }

    setIsCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setIsCopied(false), copiedDuration);
    return true;
  }, [copiedDuration]);

  return { isCopied, copy };
};
