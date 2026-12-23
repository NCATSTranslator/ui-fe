import { Dispatch, FC, ReactNode, SetStateAction, lazy, Suspense, useCallback, useState } from 'react';
import PathView from '@/features/ResultItem/components/PathView/PathView';
import LoadingBar from '@/features/Core/components/LoadingBar/LoadingBar';
import Tabs from '@/features/Core/components/Tabs/Tabs';
import Tab from '@/features/Core/components/Tabs/Tab';
import { resultToGraphData } from '@/features/ResultGraphView/utils/graphFunctions';
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';
import InfoIcon from '@/assets/icons/status/Alerts/Info.svg?react';
import { Filter } from '@/features/ResultFiltering/types/filters';
import { PathFilterState, PathRankState, Result, ResultSet } from '@/features/ResultList/types/results';
import SummaryButton from '@/features/ResultItem/components/ResultItemInteractables/SummaryButton';
import ResultSummary from '@/features/ResultItem/components/ResultSummary/ResultSummary';
import { useStreamingSummaryState, useSummaryEndpoint } from '@/features/ResultItem/hooks/resultSummaryHooks';
import styles from './ResultDetailTabs.module.scss';

const GraphView = lazy(() => import('@/features/ResultGraphView/components/GraphView/GraphView'));
const PATHS_TAB_TOOLTIP_ID = 'paths-tab-tooltip';
const PATHS_TAB = 'Paths';
const GRAPH_TAB = 'Graph';
const SUMMARY_TAB = 'Summary';

interface ResultDetailTabsProps {
  activeEntityFilters: string[];
  activeFilters: Filter[];
  graph: ReturnType<typeof resultToGraphData>;
  graphActive: boolean;
  /** Whether summaries are offered for this query. */
  hasSummary: boolean;
  hasUser: boolean;
  nameString: string;
  pathCount: number;
  pathFilterState: PathFilterState;
  pathRankState?: PathRankState;
  pk: string;
  /**
   * Renders the controls shown in the tab row, to the left of the tabs. It is handed the summary
   * button, which opens the Summary tab; false when summaries are not offered.
   */
  renderLeadingControls?: (summaryButton: ReactNode) => ReactNode;
  result: Result;
  resultSet: ResultSet | undefined;
  setGraphActive: Dispatch<SetStateAction<boolean>>;
  setShowHiddenPaths: Dispatch<SetStateAction<boolean>>;
  showHiddenPaths: boolean;
}

const ResultDetailTabs: FC<ResultDetailTabsProps> = ({
  activeEntityFilters,
  activeFilters,
  graph,
  graphActive,
  hasSummary,
  hasUser,
  nameString,
  pathCount,
  pathFilterState,
  pathRankState,
  pk,
  renderLeadingControls,
  result,
  resultSet,
  setGraphActive,
  setShowHiddenPaths,
  showHiddenPaths,
}) => {
  const [activeTab, setActiveTab] = useState(PATHS_TAB);
  const endpoint = useSummaryEndpoint();
  const summary = useStreamingSummaryState({ resultSet, result, endpoint });
  const { generate } = summary;
  // The tab exists once there is something to put in it: a summary, one on its way, or a failed attempt.
  const showSummaryTab = hasSummary && (summary.hasCached || summary.isStreaming || summary.isError || !!summary.html);

  // Kept stable: Tabs calls this from an effect to reset an active tab that no longer exists
  // (the Summary tab, on stepping to a result without one), and re-runs it when this changes.
  const handleTabSelection = useCallback((heading: string) => {
    setActiveTab(heading);
    setGraphActive(heading === GRAPH_TAB);
  }, [setGraphActive]);

  const handleSummaryClick = useCallback(() => {
    generate();
    handleTabSelection(SUMMARY_TAB);
  }, [generate, handleTabSelection]);

  const summaryButton = hasSummary && (
    <SummaryButton
      hasUser={hasUser}
      hasCachedSummary={summary.hasCached}
      onGenerateSummary={handleSummaryClick}
      nameString={nameString}
    />
  );

  return (
    <>
      <Tooltip id={PATHS_TAB_TOOLTIP_ID}>
        <span>Paths are composed of stepwise links for each result's key concepts. Select a path to explore publications and additional resources supporting each relationship.</span>
      </Tooltip>
      <Tabs
        isOpen
        className={styles.tabs}
        fadeClassName={styles.tabFade}
        tabListLeading={renderLeadingControls?.(summaryButton)}
        controlled
        activeTab={activeTab}
        handleTabSelection={handleTabSelection}
      >
        <Tab
          heading={PATHS_TAB}
          headingOverride={`${pathCount} ${pathCount === 1 ? 'Path' : 'Paths'}`}
          tooltipIcon={<InfoIcon className={styles.infoIcon} />}
          dataTooltipId={PATHS_TAB_TOOLTIP_ID}
          className={styles.pathsTab}
        >
          <PathView
            active
            activeEntityFilters={activeEntityFilters}
            activeFilters={activeFilters}
            isEven={false}
            pathArray={result.paths}
            pathFilterState={pathFilterState}
            pathRankState={pathRankState}
            pk={pk}
            pathsWrapperClassName={styles.pathsScroll}
            resultId={result.id}
            setShowHiddenPaths={setShowHiddenPaths}
            showHiddenPaths={showHiddenPaths}
            showPerPageSelect
          />
        </Tab>
        <Tab heading={GRAPH_TAB} className={styles.graphTab}>
          <Suspense fallback={<LoadingBar useIcon reducedPadding />}>
            <GraphView
              graph={graph}
              active={graphActive}
              resultSet={resultSet}
            />
          </Suspense>
        </Tab>
        {showSummaryTab
          ? (
            <Tab heading={SUMMARY_TAB} className={styles.summaryTab}>
              <ResultSummary resultName={nameString} summary={summary} />
            </Tab>
          )
          : null}
      </Tabs>
    </>
  );
};

export default ResultDetailTabs;
