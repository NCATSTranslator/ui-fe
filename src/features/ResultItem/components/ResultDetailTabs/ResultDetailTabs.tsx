import { Dispatch, FC, ReactNode, SetStateAction, lazy, Suspense } from 'react';
import PathView from '@/features/ResultItem/components/PathView/PathView';
import LoadingBar from '@/features/Core/components/LoadingBar/LoadingBar';
import Tabs from '@/features/Core/components/Tabs/Tabs';
import Tab from '@/features/Core/components/Tabs/Tab';
import { resultToGraphData } from '@/features/ResultGraphView/utils/graphFunctions';
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';
import InfoIcon from '@/assets/icons/status/Alerts/Info.svg?react';
import { Filter } from '@/features/ResultFiltering/types/filters';
import { PathFilterState, PathRankState, Result, ResultSet } from '@/features/ResultList/types/results';
import styles from './ResultDetailTabs.module.scss';

const GraphView = lazy(() => import('@/features/ResultGraphView/components/GraphView/GraphView'));
const PATHS_TAB_TOOLTIP_ID = 'paths-tab-tooltip';

interface ResultDetailTabsProps {
  activeEntityFilters: string[];
  activeFilters: Filter[];
  graph: ReturnType<typeof resultToGraphData>;
  graphActive: boolean;
  /** Rendered in the tab row, to the left of the Paths and Graph tabs. */
  leadingControls?: ReactNode;
  pathCount: number;
  pathFilterState: PathFilterState;
  pathRankState?: PathRankState;
  pk: string;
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
  leadingControls,
  pathCount,
  pathFilterState,
  pathRankState,
  pk,
  result,
  resultSet,
  setGraphActive,
  setShowHiddenPaths,
  showHiddenPaths,
}) => (
  <>
    <Tooltip id={PATHS_TAB_TOOLTIP_ID}>
      <span>Paths are composed of stepwise links for each result's key concepts. Select a path to explore publications and additional resources supporting each relationship.</span>
    </Tooltip>
    <Tabs
      isOpen
      className={styles.tabs}
      fadeClassName={styles.tabFade}
      tabListLeading={leadingControls}
      handleTabSelection={(heading) => setGraphActive(heading === 'Graph')}
    >
      <Tab
        heading="Paths"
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
      <Tab heading="Graph" className={styles.graphTab}>
        <Suspense fallback={<LoadingBar useIcon reducedPadding />}>
          <GraphView
            graph={graph}
            active={graphActive}
            resultSet={resultSet}
          />
        </Suspense>
      </Tab>
    </Tabs>
  </>
);

export default ResultDetailTabs;
