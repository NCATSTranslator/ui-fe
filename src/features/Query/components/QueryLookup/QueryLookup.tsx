import { useState, useCallback, useRef, FC } from 'react';
import styles from './QueryLookup.module.scss';
import { AutocompleteItem, AutocompleteContext } from '@/features/Query/types/querySubmission';
import Select from '@/features/Core/components/Select/Select';
import { useAutocomplete, useQuerySubmission, useNameResolverEndpoint, useSyncedAutocompleteFromNodeParams, useStateSyncedTo, HOME_QUERY_AUTOCOMPLETE_CONFIG } from '@/features/Query/hooks/customQueryHooks';
import { noop } from '@/features/Core/utils/constants';
import { withGeneMatchLabel } from '@/features/Query/utils/autocompleteFunctions';
import AutocompleteInput from '@/features/Query/components/AutocompleteInput/AutocompleteInput';
import QuerySubmitButton, { QuerySubmitButtonHandle } from '@/features/Query/components/QuerySubmitButton/QuerySubmitButton';
import { ProjectRaw } from '@/features/Projects/types/projects';
import { BIOLINK_CATEGORIES, getDefaultLookupObjectCategory } from '@/features/Query/utils/biolinkCategories';
import { getNodeIcon } from '@/features/Core/utils/entityLinks';
import DividerVert from '@/features/Core/components/DividerVert/DividerVert';

type QueryLookupProps = {
  isResults?: boolean;
  selectedProject?: ProjectRaw | null;
  shouldNavigate?: boolean;
  submissionCallback?: () => void;
  initNodeIdParam?: string | null;
  initNodeLabelParam?: string | null;
  initNodeCategoryParam?: string | null;
}

const getLookupSubjectKey = (nodeId: string | null, nodeCategory: string | null) =>
  `${nodeId ?? ''}|${nodeCategory ?? ''}`;

const QueryLookup: FC<QueryLookupProps> = ({
  isResults = false,
  selectedProject = null,
  shouldNavigate = true,
  submissionCallback = noop,
  initNodeIdParam = null,
  initNodeLabelParam = null,
  initNodeCategoryParam = null,
}) => {
  const nameResolverEndpoint = useNameResolverEndpoint();
  const submitRef = useRef<QuerySubmitButtonHandle>(null);
  const autocompleteInputRef = useRef<HTMLInputElement>(null);
  const [isError, setIsError] = useState(false);
  const [errorText, setErrorText] = useState("");
  const {
    queryItem,
    setQueryItem,
    inputText,
    setInputText,
    clear: clearSyncedItem,
  } = useSyncedAutocompleteFromNodeParams(
    initNodeIdParam,
    initNodeLabelParam,
    initNodeCategoryParam,
  );
  const lookupSubjectKey = getLookupSubjectKey(initNodeIdParam, initNodeCategoryParam);
  const [objectCategory, setObjectCategory] = useStateSyncedTo(
    getDefaultLookupObjectCategory(initNodeCategoryParam),
    lookupSubjectKey,
  );

  const {
    autocompleteItems,
    loadingAutocomplete,
    isQueryPending,
    delayedQuery,
    autocompleteVisibility,
    setAutocompleteVisibility,
  } = useAutocomplete(HOME_QUERY_AUTOCOMPLETE_CONFIG, nameResolverEndpoint);

  const { isLoading, submitLookupQuery } = useQuerySubmission('lookup', shouldNavigate, submissionCallback);

  const handleQueryItemChange = useCallback((e: string) => {
    setQueryItem(null);
    setInputText(e);
    delayedQuery(e);
  }, [delayedQuery, setQueryItem, setInputText]);

  const handleItemSelection = useCallback((item: AutocompleteItem) => {
    setIsError(false);
    const labeledItem = withGeneMatchLabel(item);
    setInputText(labeledItem.label);
    setQueryItem(labeledItem);
    setAutocompleteVisibility(false);
  }, [setAutocompleteVisibility, setInputText, setQueryItem]);

  const handleSubmission = useCallback(() => {
    if (!queryItem || queryItem.id === "") {
      setIsError(true);
      setErrorText("No search term selected, please select a valid term.");
      return;
    }
    submitLookupQuery?.(queryItem, objectCategory, selectedProject?.id?.toString() || undefined);
  }, [queryItem, objectCategory, selectedProject, submitLookupQuery]);

  const handleAutocompleteSelect = useCallback((cxt: AutocompleteContext) => {
    if (cxt.viaEnterKey) submitRef.current?.focusWithHint();
    else submitRef.current?.focus();
  }, []);

  const handleInputSubmit = useCallback((cxt: AutocompleteContext) => {
    if (cxt.event === undefined || cxt.event === null) {
      throw Error(`Developer Error in QueryLookup.tsx: In handleInputSubmit cxt.event is required but is ${cxt.event}`);
    }
    cxt.event.preventDefault();
    cxt.event.stopPropagation();
    handleSubmission();
  }, [handleSubmission]);

  return (
    <div className={`${styles.queryLookup} ${isResults ? styles.results : ''}`}>
      {isResults
        ? null
        :
          <>
            <p className={`blurb ${styles.blurb}`}>Enter a search term and select an object type to find direct connections between them</p>
            {
              isError &&
              <p className={styles.error}>{errorText}</p>
            }
            <form
              className={styles.form}
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmission();
              }}
            >
              <AutocompleteInput
                id="lookup-ac"
                value={inputText}
                onChange={handleQueryItemChange}
                onItemSelect={handleItemSelection}
                autocompleteItems={autocompleteItems}
                loadingAutocomplete={loadingAutocomplete}
                isQueryPending={isQueryPending}
                selectedItem={queryItem}
                onClear={clearSyncedItem}
                className={styles.inputContainer}
                selectedClassName={styles.selected}
                autocompleteVisibility={autocompleteVisibility}
                setAutocompleteVisibility={setAutocompleteVisibility}
                placeholder="Enter Search Term"
                handleSelect={handleAutocompleteSelect}
                handleSubmit={handleInputSubmit}
                inputRef={autocompleteInputRef}
              />
              <DividerVert className={styles.dividerVert} />
              <span className={styles.categoryIcon}>{getNodeIcon(objectCategory)}</span>
              <Select
                label=""
                name="Object Type"
                handleChange={(value) => setObjectCategory(value.toString())}
                value={objectCategory}
                noanimate
                className={styles.categorySelector}
              >
                {BIOLINK_CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.pluralLabel}</option>
                ))}
              </Select>
              <QuerySubmitButton
                ref={submitRef}
                className={styles.submitButton}
                isLoading={isLoading}
              />
            </form>
          </>
      }
    </div>
  );
};

export default QueryLookup;
