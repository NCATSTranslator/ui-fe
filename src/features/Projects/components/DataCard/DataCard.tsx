import { FC, ReactNode, MouseEvent, useState, useMemo, useRef, FormEvent, RefObject } from "react";
import styles from "./DataCard.module.scss";
import { joinClasses } from "@/features/Core/utils/classHelpers";
import OptionsIcon from '@/assets/icons/buttons/Dot Menu/Vertical Dot Menu.svg?react';
import BookmarkIcon from '@/assets/icons/navigation/Bookmark/Filled Bookmark.svg?react';
import NoteIcon from '@/assets/icons/buttons/Notes/Filled Notes.svg?react';
import CardName from "@/features/Projects/components/CardName/CardName";
import Button from "@/features/Core/components/Button/Button";
import OptionsPane from "@/features/Sidebar/components/OptionsPane/OptionsPane";
import { QueryTypeString } from "@/features/Projects/types/projects";
import CardWrapper from "@/features/Projects/components/CardWrapper/CardWrapper";
import { QueryTitleSegment } from "@/features/Projects/utils/queryTitleUtils";

interface DataCardProps {
  icon: ReactNode;
  ignoreTitleMatch?: boolean;
  title: string;
  /** Optional breakdown of the title; when provided, only the term segments are bolded */
  titleSegments?: QueryTitleSegment[];
  /** Optional secondary text rendered beneath the title (query result or path count) */
  subtitle?: string;
  searchTerm?: string;
  linkTo?: string;
  linkTarget?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  className?: string;
  'data-testid'?: string;
  options?: ReactNode;
  isRenaming?: boolean;
  onTitleChange?: (value: string) => void;
  onFormSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  textInputRef?: RefObject<HTMLInputElement | null>;
  type: 'project' | 'query' | 'canvas';
  bookmarksCount?: number;
  notesCount?: number;
  objectCountLabel?: string;
  queryCount?: number;
  queryType?: QueryTypeString;
  queriesLoading?: boolean;
  /** Optional extra text column rendered before the dates (canvas relationships) */
  extraColumnLabel?: string;
  createdTime: string;
  lastSeenTime: string;
}

const DataCard: FC<DataCardProps> = ({
  icon,
  ignoreTitleMatch = false,
  title,
  titleSegments,
  subtitle,
  searchTerm,
  linkTo,
  linkTarget,
  onClick,
  className,
  'data-testid': testId,
  options,
  isRenaming,
  onTitleChange,
  onFormSubmit,
  textInputRef,
  type,
  bookmarksCount,
  notesCount,
  objectCountLabel,
  queryCount,
  queryType,
  queriesLoading,
  extraColumnLabel,
  createdTime,
  lastSeenTime
}) => {

  const cardClassName = joinClasses(styles.dataCard, className, isRenaming && styles.isRenaming, type === 'project' && styles.projectCard, type === 'query' && styles.queryCard, type === 'canvas' && styles.canvasCard);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsAnchorRef = useRef<HTMLDivElement>(null);

  const queryTypeLabel = useMemo(() => {
    if(queryType === 'drug' || queryType === 'gene' || queryType === 'chemical') return 'Smart Query';
    if(queryType === 'pathfinder') return 'Pathfinder Query';
    if(queryType === 'lookup') return 'Lookup Query';
    return 'Unknown Query Type';
  }, [queryType]);

  const onOptionsClick = (e: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setOptionsOpen(prev => !prev);
  };

  const onOptionItemClick = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setOptionsOpen(false);
  };

  return (
    <CardWrapper
      className={cardClassName}
      onClick={onClick}
      linkTo={linkTo}
      linkTarget={linkTarget}
      testId={testId}
    >
      <div className={styles.container}>
        <CardName
          ignoreTitleMatch={ignoreTitleMatch}
          title={title}
          titleSegments={titleSegments}
          subtitle={subtitle}
          searchTerm={searchTerm}
          linkTo={linkTo}
          linkTarget={linkTarget}
          isRenaming={isRenaming}
          onTitleChange={onTitleChange}
          onFormSubmit={onFormSubmit}
          textInputRef={textInputRef}
          icon={icon}
        />
        {
          type !== 'canvas' && (
            <>
              <div className={styles.bookmarksColumn}>
                <BookmarkIcon />
                {bookmarksCount}
              </div>
              <div className={styles.notesColumn}>
                <NoteIcon />
                {notesCount}
              </div>
            </>
          )
        }
        <div className={styles.textColumn}>
          {type === 'project' && `${queriesLoading ? '-' : queryCount || '0'} Quer${queryCount === 1 ? 'y' : 'ies'}`}
          {type === 'query' && !!queryType && queryTypeLabel}
          {type === 'canvas' && objectCountLabel}
        </div>
        {
          extraColumnLabel !== undefined && (
            <div className={styles.textColumn}>
              {extraColumnLabel}
            </div>
          )
        }
        <div className={styles.date}>
          {createdTime}
        </div>
        <div className={styles.date}>
          {lastSeenTime}
        </div>
        {
          options &&
          (        
            <div className={styles.optionsColumn} ref={optionsAnchorRef}>
              <Button className={styles.optionsButton} handleClick={onOptionsClick}>
                <OptionsIcon />
              </Button>
              <OptionsPane
                open={optionsOpen}
                anchorRef={optionsAnchorRef}
                onClose={() => setOptionsOpen(false)}
                onOptionItemClick={onOptionItemClick}
              >
                {options}
              </OptionsPane>
            </div>
          )
        }
      </div>
    </CardWrapper>
  );
};

export default DataCard;
