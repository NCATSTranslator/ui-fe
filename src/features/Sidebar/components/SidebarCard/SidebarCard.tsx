import { FC, ReactNode, MouseEvent, useState, useRef, FormEvent, RefObject } from "react";
import styles from "./SidebarCard.module.scss";
import { joinClasses } from "@/features/Core/utils/classHelpers";
import OptionsIcon from '@/assets/icons/buttons/Dot Menu/Vertical Dot Menu.svg?react';
import SidebarCardTitle from "@/features/Sidebar/components/SidebarCardTitle/SidebarCardTitle";
import Button from "@/features/Core/components/Button/Button";
import OptionsPane from "@/features/Sidebar/components/OptionsPane/OptionsPane";
import CardWrapper from "@/features/Projects/components/CardWrapper/CardWrapper";
import { QueryTitleSegment } from "@/features/Projects/utils/queryTitleUtils";

interface SidebarCardProps {
  ignoreTitleMatch?: boolean;
  leftIcon: ReactNode;
  rightIcon?: ReactNode;
  title: string;
  /** Optional breakdown of the title; when provided, only the term segments are bolded */
  titleSegments?: QueryTitleSegment[];
  searchTerm?: string;
  linkTo?: string;
  linkTarget?: string;
  // onClick overrides linkTo
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  // Bottom content (metadata, counts, etc.)
  bottomLeft?: ReactNode;
  bottomRight?: ReactNode;
  className?: string;
  'data-testid'?: string;
  options?: ReactNode;
  isRenaming?: boolean;
  onTitleChange?: (value: string) => void;
  onFormSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  textInputRef?: RefObject<HTMLInputElement | null>;
}

const SidebarCard: FC<SidebarCardProps> = ({
  ignoreTitleMatch = false,
  leftIcon,
  rightIcon,
  title,
  titleSegments,
  searchTerm,
  linkTo,
  linkTarget,
  onClick,
  bottomLeft,
  bottomRight,
  className,
  'data-testid': testId,
  options,
  isRenaming,
  onTitleChange,
  onFormSubmit,
  textInputRef
}) => {

  const cardClassName = joinClasses(styles.sidebarCard, className, isRenaming && styles.isRenaming);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsAnchorRef = useRef<HTMLButtonElement>(null);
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
      title={title}
    >
      <div className={styles.leftSection}>
        {leftIcon}
      </div>
      <div className={styles.content}>
        <SidebarCardTitle
          ignoreTitleMatch={ignoreTitleMatch}
          title={title}
          titleSegments={titleSegments}
          searchTerm={searchTerm}
          linkTo={linkTo}
          linkTarget={linkTarget}
          isRenaming={isRenaming}
          onTitleChange={onTitleChange}
          onFormSubmit={onFormSubmit}
          textInputRef={textInputRef}
          rightIcon={rightIcon}
        />
        {(bottomLeft || bottomRight) && (
          <div className={styles.bottom}>
            {!bottomLeft ? null : bottomLeft}
            {!bottomRight ? null : bottomRight}
          </div>
        )}
        {
          options &&
          (        
            <div className={styles.options}>
              <Button
                className={styles.optionsButton}
                handleClick={onOptionsClick}
                ref={optionsAnchorRef}
              >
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

export default SidebarCard;
