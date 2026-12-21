import { FC, FormEvent, ReactNode, RefObject } from "react";
import styles from "@/features/Projects/components/DataCard/DataCard.module.scss";
import { Link } from "react-router-dom";
import TextInput from "@/features/Core/components/TextInput/TextInput";
import CardTitleText from "@/features/Projects/components/CardTitleText/CardTitleText";
import { QueryTitleSegment } from "@/features/Projects/utils/queryTitleUtils";
import { joinClasses } from "@/features/Core/utils/classHelpers";

interface CardNameProps {
  icon?: ReactNode;
  ignoreTitleMatch?: boolean;
  isRenaming?: boolean;
  onTitleChange?: (value: string) => void;
  onFormSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  textInputRef?: RefObject<HTMLInputElement | null>;
  linkTarget?: string;
  linkTo?: string;
  searchTerm?: string;
  /** Optional secondary text rendered beneath the title */
  subtitle?: string;
  title: string;
  /** Optional breakdown of the title; when provided, only the term segments are bolded */
  titleSegments?: QueryTitleSegment[];
}

const CardName: FC<CardNameProps> = ({
  icon,
  ignoreTitleMatch = false,
  isRenaming,
  onTitleChange,
  onFormSubmit,
  textInputRef,
  title,
  titleSegments,
  searchTerm,
  subtitle,
  linkTo,
  linkTarget,
}) => {
  const titleLine = (
    isRenaming && onTitleChange && onFormSubmit ? (
      <form onSubmit={onFormSubmit} className={styles.titleForm}>
        <TextInput value={title} handleChange={onTitleChange} iconRightClickToReset ref={textInputRef} className={styles.titleInput}/>
      </form>
    ) : (
      <CardTitleText ignoreTitleMatch={ignoreTitleMatch} searchTerm={searchTerm} title={title} titleSegments={titleSegments} />
    )
  );
  const hasSubtitle = !!subtitle && !isRenaming;
  // With a subtitle the icon lines up with the title line instead of centering against the whole stack
  const titleClassName = joinClasses(styles.title, hasSubtitle && styles.hasSubtitle);
  const titleContent = hasSubtitle ? (
    <div className={styles.titleStack}>
      <div className={styles.titleLine}>{titleLine}</div>
      <div className={styles.subtitle}>{subtitle}</div>
    </div>
  ) : titleLine;

  if (linkTo && !isRenaming) {
    return (
      <Link 
        className={titleClassName}
        to={linkTo}
        target={linkTarget}
      >
        {icon && <div className={styles.icon}>{icon}</div>}
        {titleContent}
      </Link>
    );
  }

  return (
    <div className={titleClassName}>
      {icon && <div className={styles.icon}>{icon}</div>}
      {titleContent}
    </div>
  );
};

export default CardName;
