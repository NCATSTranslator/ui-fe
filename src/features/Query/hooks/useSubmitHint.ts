import { useCallback, useEffect, useState } from 'react';

/**
 * Controls the "press enter again" hint shown on a query submit button after an
 * autocomplete item is picked with the enter key. Once shown, the hint hides on
 * any mouse press; the button hides it on blur and on activation via hideHint.
 *
 * @returns
 *   - isHintVisible: Whether the hint should currently be open
 *   - showHint: Function to open the hint
 *   - hideHint: Function to close the hint
 */
export const useSubmitHint = () => {
  const [isHintVisible, setIsHintVisible] = useState<boolean>(false);

  const showHint = useCallback(() => setIsHintVisible(true), []);
  const hideHint = useCallback(() => setIsHintVisible(false), []);

  useEffect(() => {
    if (!isHintVisible) return;

    document.addEventListener('mousedown', hideHint);
    return () => document.removeEventListener('mousedown', hideHint);
  }, [isHintVisible, hideHint]);

  return { isHintVisible, showHint, hideHint };
};
