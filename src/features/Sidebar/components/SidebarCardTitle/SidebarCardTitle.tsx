import { FC, FormEvent, ReactNode, RefObject } from "react";
import styles from "@/features/Sidebar/components/SidebarCard/SidebarCard.module.scss";
import { Link } from "react-router-dom";
import TextInput from "@/features/Core/components/TextInput/TextInput";
import { useSidebar } from "@/features/Sidebar/hooks/sidebarHooks";
import CardTitleText from "@/features/Projects/components/CardTitleText/CardTitleText";
import { QueryTitleSegment } from "@/features/Projects/utils/queryTitleUtils";

interface SidebarCardTitleProps {
  ignoreTitleMatch?: boolean;
  isRenaming?: boolean;
  linkTarget?: string;
  linkTo?: string;
  onTitleChange?: (value: string) => void;
  onFormSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  rightIcon?: ReactNode;
  searchTerm?: string;
  textInputRef?: RefObject<HTMLInputElement | null>;
  title: string;
  /** Optional breakdown of the title; when provided, only the term segments are bolded */
  titleSegments?: QueryTitleSegment[];
}

const SidebarCardTitle: FC<SidebarCardTitleProps> = ({
  ignoreTitleMatch = false,
  isRenaming,
  rightIcon,
  linkTo,
  linkTarget,
  onTitleChange,
  onFormSubmit,
  searchTerm,
  textInputRef,
  title,
  titleSegments,
}) => {
  const { addToProjectQuery, isSelectedProjectMode } = useSidebar();
  const isAddToProjectMode = !!addToProjectQuery || isSelectedProjectMode;
  const titleContent = (
    isRenaming && onTitleChange && onFormSubmit ? (
      <form onSubmit={onFormSubmit}>
        <TextInput value={title} handleChange={onTitleChange} iconRightClickToReset ref={textInputRef} className={styles.titleInput}/>
      </form>
    ) : (
      <CardTitleText ignoreTitleMatch={ignoreTitleMatch} searchTerm={searchTerm} title={title} titleSegments={titleSegments} />
    )
  );
  const rightIconElement = rightIcon && <div className={styles.rightIcon}>{rightIcon}</div>;

  if (linkTo && !isRenaming && !isAddToProjectMode) {
    return (
      <Link
        className={styles.title}
        to={linkTo}
        target={linkTarget}
      >
        {titleContent}
        {rightIconElement}
      </Link>
    );
  }

  return (
    <div className={styles.title}>
      {titleContent}
      {rightIconElement}
    </div>
  );
};

export default SidebarCardTitle;
