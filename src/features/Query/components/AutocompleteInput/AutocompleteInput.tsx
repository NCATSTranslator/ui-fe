import { FC, useRef, useState, useCallback, useEffect, KeyboardEvent, RefObject } from 'react';
import styles from './AutocompleteInput.module.scss';
import TextInput from '@/features/Core/components/TextInput/TextInput';
import Autocomplete from '@/features/Core/components/Autocomplete/Autocomplete';
import { AutocompleteItem, AutocompleteContext } from '@/features/Query/types/querySubmission';
import OutsideClickHandler from '@/features/Core/components/OutsideClickHandler/OutsideClickHandler';
import QuestionIcon from '@/assets/icons/buttons/Search.svg?react';
import CloseIcon from '@/assets/icons/buttons/Close/Close.svg?react';
import SwapIcon from '@/assets/icons/buttons/Swap.svg?react';
import { joinClasses } from '@/features/Core/utils/classHelpers';
import { getNodeIcon } from '@/features/Core/utils/entityLinks';
import Button from '@/features/Core/components/Button/Button';
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';

interface AutocompleteInputProps {
  id: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onItemSelect: (item: AutocompleteItem) => void;
  autocompleteItems: AutocompleteItem[] | null;
  loadingAutocomplete: boolean;
  /** True while typed text has not been queried yet, so the listed items may not match it */
  isQueryPending: boolean;
  selectedItem?: AutocompleteItem | null;
  onClear: () => void;
  autocompleteVisibility: boolean;
  setAutocompleteVisibility: (state: boolean) => void;
  className?: string;
  selectedClassName?: string;
  handleSelect: (cxt: AutocompleteContext) => void;
  handleSubmit: (cxt: AutocompleteContext) => void;
  inputRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  handleSwapTerms?: () => void;
  showDisclaimer?: boolean;
}

interface AutocompleteInputIconProps {
  handleSwapTerms?: () => void;
  selectedItem?: AutocompleteItem | null;
}

const AutocompleteInputIcon: FC<AutocompleteInputIconProps> = ({ handleSwapTerms, selectedItem }) => (
  <>
    {
      handleSwapTerms &&
      <>
        <Button iconOnly iconLeft={<SwapIcon/>} handleClick={handleSwapTerms} variant="secondary" dataTooltipId="swap-terms-tooltip" />
        <Tooltip id="swap-terms-tooltip">
          <span>Swap Search Terms</span>
        </Tooltip>
      </>
    }
    {selectedItem?.types ? getNodeIcon(selectedItem.types[0]) : <QuestionIcon/>}
  </>
);

const AutocompleteInput: FC<AutocompleteInputProps> = ({
  id,
  placeholder,
  value,
  onChange,
  onItemSelect,
  autocompleteItems,
  loadingAutocomplete,
  isQueryPending,
  autocompleteVisibility,
  selectedItem,
  onClear,
  setAutocompleteVisibility,
  className = '',
  selectedClassName = '',
  handleSelect,
  handleSubmit,
  inputRef,
  handleSwapTerms,
  showDisclaimer = false,
}) => {
  const autocompleteItemsRef = useRef<HTMLDivElement>(null);
  const autocompleteContainerRef = useRef<HTMLDivElement>(null);
  const autocompleteItemsContainerRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [scrollingIndex, setScrollingIndex] = useState<number>(-1);
  
  useEffect(() => setAutocompleteVisibility(true), [loadingAutocomplete, setAutocompleteVisibility]);

  const handleAutocompleteScrolling = useCallback((index: number) => {
    const isValidIndex = index >= 0 && index < (autocompleteItems?.length || 0);
    const isValidScroll = autocompleteItemsContainerRef?.current && isValidIndex;
    if (!isValidScroll) return;

    const itemElements = autocompleteItemsContainerRef?.current?.children;
    if (itemElements && itemElements[index]) {
      const selectedItem = itemElements[index] as HTMLElement;
      const container = autocompleteContainerRef?.current;
      if (container) {
        // Use scrollIntoView for better browser compatibility and smoother scrolling
        selectedItem.scrollIntoView({
          block: 'nearest',
          behavior: 'smooth'
        });
      }
    }
  }, [autocompleteItems]);

  // Select the listed item at the given index as a result of the enter key
  const selectItemAt = useCallback((index: number) => {
    if (!autocompleteItems) return;
    setSelectedIndex(index);
    setScrollingIndex(index);
    onItemSelect(autocompleteItems[index]);
    handleSelect({id: id, viaEnterKey: true});
  }, [autocompleteItems, onItemSelect, handleSelect, id]);

  const handleAutocompleteKeyDown = useCallback((event: KeyboardEvent) => {
    if (!autocompleteItems || autocompleteItems.length === 0 || loadingAutocomplete) return;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();
        setScrollingIndex(prev => {
          const autocompleteIndex = prev < autocompleteItems.length - 1 ? prev + 1 : 0;
          // Scroll the new selected item into view
          handleAutocompleteScrolling(autocompleteIndex);
          return autocompleteIndex;
        });
        break;
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        setScrollingIndex(prev => {
          const autocompleteIndex = prev > 0 ? prev - 1 : -1;
          // Scroll the new selected item into view
          if (autocompleteIndex >= 0) {
            handleAutocompleteScrolling(autocompleteIndex);
          } else if (inputRef.current !== null) {
            inputRef.current.focus();
          } else {
            console.error('AutocompleteInput.tsx: inputRef is unexpectedly null');
          }
          return autocompleteIndex;
        });
        break;
      case 'Enter':
        event.preventDefault();
        event.stopPropagation();
        if (scrollingIndex >= 0 && scrollingIndex < autocompleteItems.length) selectItemAt(scrollingIndex);
        break;
    }
  }, [autocompleteItems, scrollingIndex, loadingAutocomplete, handleAutocompleteScrolling, selectItemAt, inputRef]);

  // With no term selected yet, enter picks from the open list instead of submitting.
  // A list that is loading or does not reflect the typed text yet is never picked from.
  const selectFromListOnEnter = (): boolean => {
    const canSelect = !selectedItem && autocompleteVisibility && !loadingAutocomplete && !isQueryPending
      && !!autocompleteItems && autocompleteItems.length > 0;
    if (!canSelect) return false;

    // Prefer an item the user has highlighted, otherwise take the top one
    selectItemAt(scrollingIndex >= 0 && scrollingIndex < autocompleteItems.length ? scrollingIndex : 0);
    return true;
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        if (autocompleteItems && autocompleteItems.length > 0 && autocompleteItemsRef.current) {
          autocompleteItemsRef.current.focus();
          handleAutocompleteKeyDown(event);
        }
        break;
      case 'Enter':
        // Enter on a nested button (clear, swap terms) activates that button
        if ((event.target as HTMLElement).closest('button')) break;
        event.preventDefault();
        event.stopPropagation();
        // A held key would otherwise select and then immediately submit
        if (event.repeat) break;
        if (!selectFromListOnEnter()) handleSubmit({id: id, event: event});
        break;
    }
  }
  const handleOutsideClick = () => {
    setAutocompleteVisibility(false);
    setScrollingIndex(selectedIndex);
  }

  const inputContainerClassNames = joinClasses(
    styles.inputContainer,
    handleSwapTerms && styles.swapTerms,
    className
  );

  return (
    <OutsideClickHandler
      onOutsideClick={handleOutsideClick}
      className={inputContainerClassNames}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
    >
      <TextInput
        ref={inputRef}
        placeholder={placeholder}
        handleChange={(e: string) => {
          setScrollingIndex(-1);
          setSelectedIndex(-1);
          onChange(e);
        }}
        handleFocus={() => {setAutocompleteVisibility(true)}}
        className={`${styles.input} ${!!selectedItem && styles.selected} ${selectedClassName}`}
        value={value}
        iconLeft={<AutocompleteInputIcon handleSwapTerms={handleSwapTerms} selectedItem={selectedItem} />}
        iconLeftClassName={styles.iconLeft}
        iconRight={!!selectedItem && onClear ?
          <button
            type="button"
            className={styles.close}
            aria-label="Clear search term"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClear();
            }}
          >
            <CloseIcon/>
          </button> :
          false
        }
      />
      {
        autocompleteVisibility &&
        <Autocomplete
          isLoading={loadingAutocomplete}
          items={autocompleteItems}
          scrollingIndex={scrollingIndex}
          setScrollingIndex={setScrollingIndex}
          setSelectedIndex={setSelectedIndex}
          handleItemClick={onItemSelect}
          handleKeyDown={handleAutocompleteKeyDown}
          handleScrolling={handleAutocompleteScrolling}
          handleSelect={() => handleSelect({id: id})}
          autocompleteItemsRef={autocompleteItemsRef}
          itemsContainerRef={autocompleteItemsContainerRef}
          containerRef={autocompleteContainerRef}
          showDisclaimer={showDisclaimer}
        />
      }
    </OutsideClickHandler>
  )
};

export default AutocompleteInput;
