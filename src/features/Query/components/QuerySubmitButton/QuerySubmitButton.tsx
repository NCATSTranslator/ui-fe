import { FC, KeyboardEvent, Ref, useId, useImperativeHandle, useRef } from 'react';
import ArrowRight from '@/assets/icons/directional/Arrows/Arrow Right.svg?react';
import loadingIcon from '@/assets/images/loading/loading-white.png';
import Button from '@/features/Core/components/Button/Button';
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';
import { useSubmitHint } from '@/features/Query/hooks/useSubmitHint';

export interface QuerySubmitButtonHandle {
  focus: () => void;
  /** Focus the button and show the "press enter again" hint, if the button can take focus */
  focusWithHint: () => void;
  click: () => void;
}

interface QuerySubmitButtonProps {
  ref?: Ref<QuerySubmitButtonHandle>;
  isLoading: boolean;
  disabled?: boolean;
  className?: string;
}

const QuerySubmitButton: FC<QuerySubmitButtonProps> = ({ ref, isLoading, disabled = false, className }) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const { isHintVisible, showHint, hideHint } = useSubmitHint();

  useImperativeHandle(ref, () => ({
    focus: () => buttonRef.current?.focus(),
    focusWithHint: () => {
      const button = buttonRef.current;
      if (!button) return;
      button.focus();
      // A disabled button cannot take focus, so it would never blur to dismiss the hint
      if (document.activeElement === button) showHint();
    },
    click: () => buttonRef.current?.click(),
  }), [showHint]);

  // The enter press that selects a term moves focus here, so if the key is held its
  // repeats land on this button and would submit straight away
  const ignoreHeldEnter = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
  };

  return (
    <>
      <Button
        ref={buttonRef}
        type='submit'
        className={className}
        iconOnly
        disabled={disabled}
        ariaLabel="Submit query"
        aria-describedby={isHintVisible ? hintId : undefined}
        dataTooltipId={hintId}
        handleClick={hideHint}
        onBlur={hideHint}
        onKeyDown={ignoreHeldEnter}
      >
        {
          isLoading
          ?
            <img
              src={loadingIcon}
              className="loadingIcon"
              alt="loading icon"
            />
          :
            <ArrowRight/>
        }
      </Button>
      {
        // Mounted only while shown: an idle tooltip stays in the DOM invisibly once the
        // button is hovered or focused, and would sit over the search input. Anchored to the
        // button's end so it stays above the button instead of flipping over the input.
        isHintVisible &&
        <Tooltip id={hintId} isOpen clickable={false} delayShow={0} place="top-end">
          <span>Press enter again or click here to submit.</span>
        </Tooltip>
      }
    </>
  );
};

export default QuerySubmitButton;
