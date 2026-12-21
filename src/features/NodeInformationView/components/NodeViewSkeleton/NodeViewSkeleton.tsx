import { FC } from 'react';
import SkeletonBar from '@/features/Core/components/SkeletonBar/SkeletonBar';
import ViewTopBar from '@/features/Navigation/components/ViewTopBar/ViewTopBar';
import { joinClasses } from '@/features/Core/utils/classHelpers';
import viewStyles from '@/features/NodeInformationView/components/NodeInformationView/NodeInformationView.module.scss';
import sectionStyles from '@/features/NodeInformationView/components/NodeInfoSection/NodeInfoSection.module.scss';

interface SkeletonSectionProps {
  /** Height of the block standing in for the section's content. */
  contentHeight: string;
}

const SkeletonSection: FC<SkeletonSectionProps> = ({ contentHeight }) => (
  <div className={sectionStyles.section}>
    <SkeletonBar width="160px" height="20px" />
    <SkeletonBar width="100%" height={contentHeight} />
  </div>
);

/**
 * Placeholder for the node information view while its node loads. Uses the view's own layout
 * and section classes so the columns and dividers sit where the loaded sections will.
 */
const NodeViewSkeleton: FC = () => (
  <div className={viewStyles.nodeInformationView} aria-busy="true">
    <ViewTopBar/>
    <div className={viewStyles.top}>
      <SkeletonBar width="240px" height="36px" />
    </div>
    <div className={joinClasses(viewStyles.grid, viewStyles.split)}>
      <div className={viewStyles.column}>
        <SkeletonSection contentHeight="140px" />
        <SkeletonSection contentHeight="96px" />
        <SkeletonSection contentHeight="96px" />
      </div>
      <div className={joinClasses(viewStyles.column, viewStyles.secondary)}>
        <SkeletonSection contentHeight="96px" />
        <SkeletonSection contentHeight="64px" />
        <SkeletonSection contentHeight="120px" />
      </div>
    </div>
  </div>
);

export default NodeViewSkeleton;
