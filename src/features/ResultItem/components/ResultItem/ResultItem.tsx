import { useCallback, FC, useMemo, memo } from 'react';
import styles from './ResultItem.module.scss';
import { formatBiolinkEntity, formatBiolinkNode } from '@/features/Core/utils/stringFormatters';
import { getARATagsFromResultTags, getNodeDescription, handleTagClick } from '@/features/ResultItem/utils/utilities';
import { useResultCounts } from '@/features/ResultItem/hooks/useResultCounts';
import ClampedDescription from '@/features/ResultItem/components/ClampedDescription/ClampedDescription';
import BookmarkConfirmationModal from '@/features/ResultItem/components/BookmarkConfirmationModal/BookmarkConfirmationModal';
import { Save } from '@/features/UserAuth/utils/userApi';
import { useBookmarkItem } from '@/features/ResultItem/hooks/useBookmarkItem';
import { useSelector } from 'react-redux';
import { getResultSetById, getNodeById, getNodeSpecies } from '@/features/ResultList/slices/resultsSlice';
import { currentUser } from '@/features/UserAuth/slices/userSlice';
import { Path, Result, ResultBookmark } from '@/features/ResultList/types/results';
import { trackEvent } from '@/features/Analytics/utils/dataLayer';
import { useResultListContext } from '@/features/ResultList/context/ResultListContext';
import ResultItemName from '@/features/ResultItem/components/ResultItemName/ResultItemName';
import ResultItemInteractables from '@/features/ResultItem/components/ResultItemInteractables/ResultItemInteractables';
import ResultItemSummaryControl from '@/features/ResultItem/components/ResultItemInteractables/ResultItemSummaryControl';
import ResultItemTag from '@/features/ResultItem/components/ResultItemTag/ResultItemTag';
import { joinClasses } from '@/features/Core/utils/classHelpers';
import PathView from '@/features/ResultItem/components/PathView/PathView';
import { useResultCanvasDrag } from '@/features/ResultItem/hooks/useResultCanvasDrag';
import { useResultSummaryEnabled } from '@/features/ResultItem/hooks/resultSummaryHooks';
import dragStyles from '@/features/DragAndDrop/styles/resultEntityDraggable.module.scss';
import ResultEvidenceSummary from '@/features/ResultItem/components/ResultEvidenceSummary/ResultEvidenceSummary';
import { isOneHopPath, isStringArray } from '@/features/Core/utils/resultHelpers';

type ResultItemProps = {
  bookmarkItem?: Save | null;
  isEven: boolean;
  isInUserSave?: boolean;
  result: Result | ResultBookmark;
  /** 1-based position in the full result list; reported on result_opened. */
  resultRank?: number;
}

const ResultItem: FC<ResultItemProps> = ({
    bookmarkItem,
    isEven = false,
    isInUserSave = false,
    result,
    resultRank
  }) => {

  const {
    activateNotes,
    activeEntityFilters,
    activeFilters,
    availableFilters,
    handleFilter,
    isLookup,
    isPathfinder,
    pathFilterState,
    pathRankState,
    setShowHiddenPaths,
    showHiddenPaths,
    pk,
    resultsNavigate,
  } = useResultListContext();
  const resultSet = useSelector(getResultSetById(pk));
  const roleCount: number = (!!result) ? Object.keys(result.tags).filter(tag => tag.includes("role")).length : 0;
  const { evidenceCounts, pathCount, maxEvidenceTotal } = useResultCounts(resultSet, result);
  const user = useSelector(currentUser);
  const hasSummary = useResultSummaryEnabled();

  const {
    isBookmarked,
    hasNotes: itemHasNotes,
    confirmModalOpen: bookmarkRemovalConfirmationModalOpen,
    setConfirmModalOpen: setBookmarkRemovalConfirmationModalOpen,
    handleBookmarkClick,
    handleNotesClick: handleNotesClickHook,
    handleRemovalApproval: handleBookmarkRemovalApproval,
    resetRemovalApproval,
  } = useBookmarkItem({ bookmarkItem: bookmarkItem ?? null, result, resultSet });

  const subjectNode = useMemo(() => getNodeById(resultSet, result.subject), [resultSet, result.subject]);
  const objectNode = useMemo(() => getNodeById(resultSet, result.object), [resultSet, result.object]);
  const typeString: string = (!!subjectNode?.types[0]) ? formatBiolinkEntity(subjectNode?.types[0]) : '';
  const nameString: string = (!!result?.drug_name && !!subjectNode) ? formatBiolinkNode(result.drug_name, typeString, getNodeSpecies(subjectNode)) : '';
  const resultDescription = subjectNode ? getNodeDescription(subjectNode) : null;

  // Lookup rows preview only the direct relationships; longer paths stay
  // available in the result detail view.
  const lookupPaths = useMemo((): string[] | Path[] => {
    if (!isLookup || !resultSet) return [];
    if (isStringArray(result.paths))
      return result.paths.filter(id => isOneHopPath(resultSet.data.paths[id]));
    return result.paths.filter(isOneHopPath);
  }, [isLookup, resultSet, result.paths]);

  // Declared after subjectNode so the event can carry the real CURIE rather
  // than the internal result ID, which means nothing outside a single session.
  const handleResultClick = useCallback(() => {
    trackEvent('result_opened', {
      result_curie: subjectNode?.curies?.[0],
      result_rank: resultRank,
      path_count: pathCount,
    });
    resultsNavigate(`/results/${result.id}`);
  }, [resultsNavigate, result.id, subjectNode, pathCount, resultRank]);

  const descriptionPanelClass = joinClasses(styles.descriptionPanel, roleCount > 0 && !isInUserSave && styles.hasTags, (!!resultDescription && !isPathfinder) && styles.hasDescription, !!isInUserSave && styles.inUserSave);

  const handleNotesClick = useCallback(async () => {
    await handleNotesClickHook(activateNotes, nameString);
  }, [handleNotesClickHook, activateNotes, nameString]);

  const {
    setNodeRef: setResultDragRef,
    attributes: resultDragAttributes,
    listeners: resultDragListeners,
    isDragging: isResultDragging,
    showDragCursor: showResultDragCursor,
    onContextMenu: handleResultContextMenu,
  } = useResultCanvasDrag(result.id, pk);

  if(!resultSet)
    return null;


  return (
    <div
      ref={setResultDragRef}
      className={joinClasses(
        'result',
        styles.result,
        isPathfinder && styles.pathfinder,
        showResultDragCursor && dragStyles.draggable,
        isResultDragging && dragStyles.dragging,
      )}
      data-result-curie={result.subject}
      data-result-name={nameString}
      data-aras={result.tags ? getARATagsFromResultTags(result.tags).toString() : ''}
      onClick={handleResultClick}
      onContextMenu={handleResultContextMenu}
      {...resultDragListeners}
      {...resultDragAttributes}
    >
      <div className={styles.top}>
        <div className={styles.info}>
          <div className={styles.nameRow}>
            <div className={joinClasses(styles.nameContainer, styles.resultSub)}>
              <ResultItemName
                isPathfinder={isPathfinder}
                subjectNode={subjectNode}
                objectNode={objectNode}
                item={result}
                activeEntityFilters={activeEntityFilters}
                nameString={nameString}
              />
            </div>
            <ResultItemInteractables
              handleBookmarkClick={handleBookmarkClick}
              handleNotesClick={handleNotesClick}
              hasNotes={itemHasNotes}
              hasUser={!!user}
              isBookmarked={isBookmarked}
              isEven={isEven}
              isPathfinder={isPathfinder}
              nameString={nameString}
              summaryButton={hasSummary &&
                <ResultItemSummaryControl hasUser={!!user} nameString={nameString} result={result} resultSet={resultSet} />}
            />
          </div>
          <div className={descriptionPanelClass}>
            {
              result.tags && roleCount > 0 && availableFilters &&
              <div className={styles.tags}>
                {
                  Object.keys(result.tags).map((fid) => {
                    return(
                      <ResultItemTag
                        key={fid}
                        activeFilters={activeFilters}
                        availableFilters={availableFilters}
                        fid={fid}
                        handleFilter={handleFilter}
                        handleTagClick={handleTagClick}
                      />
                    )
                  })
                }
              </div>
            }
            {
              !!resultDescription && !isPathfinder &&
              <ClampedDescription
                description={resultDescription}
                searchWords={activeEntityFilters}
                className={styles.description}
              />
            }
            {
              isLookup && lookupPaths.length > 0 &&
              <div className={styles.lookupPathViewContainer}>
                <PathView
                  active
                  activeEntityFilters={activeEntityFilters}
                  activeFilters={activeFilters}
                  isEven={isEven}
                  isLookup
                  pathArray={lookupPaths}
                  pathFilterState={pathFilterState ?? {}}
                  pathRankState={pathRankState}
                  pk={pk ?? ''}
                  resultId={result.id}
                  setShowHiddenPaths={setShowHiddenPaths}
                  showHiddenPaths={showHiddenPaths}
                />
              </div>
            }
          </div>
        </div>
        <ResultEvidenceSummary evidenceCounts={evidenceCounts} maxEvidenceTotal={maxEvidenceTotal} pathCount={pathCount} />
      </div>
      <BookmarkConfirmationModal
        isOpen={bookmarkRemovalConfirmationModalOpen}
        onApprove={handleBookmarkRemovalApproval}
        onClose={()=>{
          setBookmarkRemovalConfirmationModalOpen(false);
          resetRemovalApproval();
        }}
      />
    </div>
  );
}

export default memo(ResultItem);
