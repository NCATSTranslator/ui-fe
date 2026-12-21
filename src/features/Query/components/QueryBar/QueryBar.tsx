import { FC, FormEvent, useRef } from 'react';
import styles from './QueryBar.module.scss';
import cloneDeep from 'lodash/cloneDeep';
import { AutocompleteItem, AutocompleteContext, QueryItem, QueryType } from '@/features/Query/types/querySubmission';
import AutocompleteInput from '@/features/Query/components/AutocompleteInput/AutocompleteInput';
import QuerySubmitButton, { QuerySubmitButtonHandle } from '@/features/Query/components/QuerySubmitButton/QuerySubmitButton';

type QueryBarProps = {
  handleSubmission: (item: QueryItem | null) => void;
  handleChange: (value: string) => void;
  queryType?: QueryType;
  queryItem?: QueryItem;
  value?: string;
  autocompleteItems: AutocompleteItem[] | null;
  autocompleteLoading: boolean;
  autocompleteQueryPending: boolean;
  handleItemClick: (item: AutocompleteItem) => void;
  autocompleteVisibility: boolean;
  setAutocompleteVisibility: (state: boolean) => void;
  onClearQueryItem: () => void;
  isLoading?: boolean;
}

const QueryBar: FC<QueryBarProps> = ({
  handleSubmission,
  handleChange,
  queryType,
  queryItem,
  value = '',
  autocompleteItems,
  autocompleteLoading,
  autocompleteQueryPending,
  handleItemClick,
  isLoading = false,
  autocompleteVisibility,
  setAutocompleteVisibility,
  onClearQueryItem,
}) => {
  const autocompleteId = 'ac';
  const autocompleteInputRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<QuerySubmitButtonHandle>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validAutocompleteItems = autocompleteItems && autocompleteItems.length > 0;
    const validSubmission = queryItem && (queryItem.node !== null || validAutocompleteItems);
    if (!validSubmission) {
      handleSubmission(null);
      return;
    }
    if (queryItem.node === null && validAutocompleteItems) {
      handleItemClick(autocompleteItems[0]);
      const newQueryItem = cloneDeep(queryItem);
      newQueryItem.node = autocompleteItems[0];
      handleSubmission(newQueryItem);
    } else {
      handleSubmission(queryItem);
    }
  }

  const handleAutocompleteSelect = (cxt: AutocompleteContext) => {
    if (cxt.viaEnterKey) submitRef.current?.focusWithHint();
    else submitRef.current?.focus();
  };
  const handleInputSubmit = (cxt: AutocompleteContext) => {
    if (cxt.event === undefined || cxt.event === null) {
      throw Error(`Developer Error in QueryBar.tsx: \n  In handleInputSubmit cxt.event is required but is ${cxt.event}`);
    }
    if (queryItem?.node) {
      cxt.event.preventDefault();
      cxt.event.stopPropagation();
      submitRef.current?.click();
    }
  }

  const placeholder = queryType?.placeholder ?? '';

  return (
    <form
      onSubmit={handleSubmit}
      className={styles.form}
    >
      <div className={styles.inputContainer}>
        <AutocompleteInput
          id={autocompleteId}
          placeholder={placeholder}
          value={value}
          onChange={handleChange}
          onItemSelect={handleItemClick}
          autocompleteItems={autocompleteItems}
          loadingAutocomplete={autocompleteLoading}
          isQueryPending={autocompleteQueryPending}
          selectedItem={queryItem?.node || null}
          className={styles.autocompleteInput}
          autocompleteVisibility={autocompleteVisibility}
          setAutocompleteVisibility={setAutocompleteVisibility}
          onClear={onClearQueryItem}
          handleSelect={handleAutocompleteSelect}
          handleSubmit={handleInputSubmit}
          inputRef={autocompleteInputRef}
        />
        <QuerySubmitButton
          ref={submitRef}
          className={styles.submitButton}
          isLoading={isLoading}
          disabled={isLoading}
        />
      </div>
    </form>
  );
}

export default QueryBar;
