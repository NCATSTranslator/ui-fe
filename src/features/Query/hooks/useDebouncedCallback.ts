import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import debounce from 'lodash/debounce';

/**
 * Debounces a callback and reports whether a call is still waiting out the delay.
 * The latest callback is always the one invoked, so it may change between renders
 * without resetting the timer. A waiting call is cancelled on unmount.
 *
 * @param callback - Function to invoke once calls stop for the given wait
 * @param wait - Debounce delay in milliseconds
 * @returns
 *   - run: Debounced function, stable across renders
 *   - cancel: Function to drop a waiting call
 *   - isPending: Whether a call is waiting to be invoked
 */
export const useDebouncedCallback = <Args extends unknown[]>(callback: (...args: Args) => void, wait: number) => {
  const [isPending, setIsPending] = useState<boolean>(false);

  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const debounced = useMemo(
    () => debounce((...args: Args) => {
      setIsPending(false);
      callbackRef.current(...args);
    }, wait),
    [wait]
  );

  useEffect(() => () => debounced.cancel(), [debounced]);

  const run = useCallback((...args: Args) => {
    setIsPending(true);
    debounced(...args);
  }, [debounced]);

  const cancel = useCallback(() => {
    debounced.cancel();
    setIsPending(false);
  }, [debounced]);

  return { run, cancel, isPending };
};
