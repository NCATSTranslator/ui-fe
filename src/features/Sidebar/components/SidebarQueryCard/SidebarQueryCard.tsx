import { FC, useMemo } from "react";
import { UserQueryObject } from "@/features/Projects/types/projects";
import StatusIndicator from "@/features/Projects/components/StatusIndicator/StatusIndicator";
import BookmarkIcon from '@/assets/icons/navigation/Bookmark/Filled Bookmark.svg?react';
import NoteIcon from '@/assets/icons/buttons/Notes/Filled Notes.svg?react';
import { useGetQueryCardTitle, useQueryLink } from "@/features/Projects/hooks/customHooks";
import SidebarCard from "@/features/Sidebar/components/SidebarCard/SidebarCard";
import styles from "@/features/Sidebar/components/SidebarCard/SidebarCard.module.scss";
import { DraggableCard } from "@/features/DragAndDrop/components/DraggableCard/DraggableCard";
import { DraggableData } from "@/features/DragAndDrop/types/types";
import { useProjectModals } from "@/features/Projects/hooks/useProjectModals";
import Button from "@/features/Core/components/Button/Button";
import FolderPlusIcon from '@/assets/icons/projects/folderplus.svg?react';
import ShareIcon from '@/assets/icons/buttons/Share.svg?react';
import TrashIcon from '@/assets/icons/buttons/Trash.svg?react';
import { joinClasses } from "@/features/Core/utils/classHelpers";
import { useLocation } from "react-router-dom";
import { useSidebar } from "@/features/Sidebar/hooks/sidebarHooks";
import { getQueryTitleSegments } from "@/features/Projects/utils/queryTitleUtils";
import { getQueryResultCountLabel } from "@/features/Projects/utils/utilities";

interface SidebarQueryCardProps {
  className?: string;
  isActiveQuery?: boolean;
  query: UserQueryObject;
  searchTerm?: string;
}

const SidebarQueryCard: FC<SidebarQueryCardProps> = ({
  className,
  isActiveQuery = false,
  query,
  searchTerm
}) => {
  const { title } = useGetQueryCardTitle(query);
  const titleSegments = useMemo(() => getQueryTitleSegments(title, query.data.query), [title, query.data.query]);
  const resultCountLabel = getQueryResultCountLabel(query);
  const { openDeleteQueriesModal, openShareQueryModal } = useProjectModals();
  const { activePanelId, setAddToProjectMode, togglePanel } = useSidebar();
  const combinedClassName = joinClasses(className, isActiveQuery && styles.activeQuery);

  const currentPage = useLocation().pathname.replace('/', '');
  const disableDragging = useMemo(() => {
    return query.data.deleted || !currentPage.includes('projects');
  }, [query.data.deleted, currentPage]);

  const queryURL = useQueryLink(query);
  
  const leftIcon = <StatusIndicator status={query.status} />;
  
  const bottomLeft = (
    <>
      <span className={styles.count}>
        <BookmarkIcon />
        {query.data.bookmark_ids.length}
      </span>
      <span className={styles.count}>
        <NoteIcon />
        {query.data.note_count}
      </span>
      {resultCountLabel && <span className={styles.count}>{resultCountLabel}</span>}
    </>
  );
  
  const handleAddToProject = () => {
    setAddToProjectMode(query);
    if (activePanelId !== 'queries') {
      togglePanel('queries');
    }
  };
  const handleShareQuery = () => {
    openShareQueryModal(query);
  };
  const handleDeleteQuery = () => {
    openDeleteQueriesModal([query]);
  };

  const options = (
    <>
      <Button handleClick={handleAddToProject} iconLeft={<FolderPlusIcon className={styles.folderPlusIcon} />} className={styles.addToProjectButton}>Add to Project</Button>
      <Button handleClick={handleShareQuery} iconLeft={<ShareIcon />}>Share Link</Button>
      <Button handleClick={handleDeleteQuery} iconLeft={<TrashIcon />}>Delete Query</Button>
    </>
  );

  const draggableData: DraggableData = {
    type: 'query',
    data: query,
  };
  return (
    <DraggableCard id={query.data.qid} data={draggableData} disableDraggingOnly={disableDragging}>
      <SidebarCard
        className={combinedClassName}
        leftIcon={leftIcon}
        title={title}
        titleSegments={titleSegments}
        searchTerm={searchTerm}
        linkTo={queryURL}
        bottomLeft={bottomLeft}
        data-testid="sidebar-query-card"
        options={options}
      />
    </DraggableCard>
  );
};

export default SidebarQueryCard;