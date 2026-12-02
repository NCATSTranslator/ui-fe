import { FC, MouseEvent, ReactNode, useCallback, useState, useMemo } from "react";
import styles from './ResultItemInteractables.module.scss';
import MenuIcon from '@/assets/icons/buttons/Dot Menu/Horizontal Dot Menu.svg?react';
import OutsideClickHandler from '@/features/Core/components/OutsideClickHandler/OutsideClickHandler';
import { sanitizeNameString } from "@/features/ResultItem/hooks/useResultItemInteractables";
import { useResponsiveBreakpoint } from "@/features/Core/hooks/useResponsiveBreakpoint";
import BookmarkButton from "@/features/ResultItem/components/ResultItemInteractables/BookmarkButton";
import NotesButton from "@/features/ResultItem/components/ResultItemInteractables/NotesButton";

interface ResultItemInteractablesProps {
  /** Renders the buttons as bare icons, without the filled button background. */
  bare?: boolean;
  handleBookmarkClick: () => Promise<string | number | false | null>;
  handleNotesClick: () => Promise<void>;
  hasNotes: boolean;
  hasUser: boolean;
  isBookmarked: boolean;
  isEven: boolean;
  isPathfinder: boolean;
  nameString: string;
  /** The summary control, shown ahead of the bookmark and notes buttons; omitted when summaries are off. */
  summaryButton?: ReactNode;
}

const ResultItemInteractables: FC<ResultItemInteractablesProps> = ({
  handleBookmarkClick,
  handleNotesClick,
  hasNotes,
  hasUser,
  isBookmarked,
  isEven,
  isPathfinder,
  nameString,
  summaryButton,
  bare = false,
}) => {
  const belowBreakpoint = useResponsiveBreakpoint();
  const nameStringNoApostrophes = useMemo(() => sanitizeNameString(nameString), [nameString]);

  const [isOpen, setIsOpen] = useState(false);

  const handleOutsideClick = useCallback(() => {
    if (isOpen) {
      setIsOpen(false);
    }
  }, [isOpen]);

  // The whole result row navigates on click, so every control here has to keep
  // its own click from bubbling up to it.
  const stopPropagation = useCallback((e: MouseEvent) => e.stopPropagation(), []);

  return (
    <OutsideClickHandler
      className={`${styles.interactables} ${!!isEven && styles.even} ${bare ? styles.bare : ''}`}
      onOutsideClick={handleOutsideClick}
    >
      {(belowBreakpoint && !isPathfinder) && (
        <button
          className={styles.icon}
          onClick={(e) => { e.stopPropagation(); setIsOpen(prev => !prev); }}
        >
          <MenuIcon/>
        </button>
      )}

      <div
        className={`${styles.interactablesContainer} ${belowBreakpoint && styles.belowBreakpoint} ${isOpen && styles.isOpen}`}
        onClick={stopPropagation}
      >
        {summaryButton}

        <BookmarkButton
          hasUser={hasUser}
          isPathfinder={isPathfinder}
          isBookmarked={isBookmarked}
          onBookmarkClick={handleBookmarkClick}
          nameStringNoApostrophes={nameStringNoApostrophes}
        />

        <NotesButton
          hasUser={hasUser}
          isPathfinder={isPathfinder}
          hasNotes={hasNotes}
          onNotesClick={handleNotesClick}
          nameStringNoApostrophes={nameStringNoApostrophes}
        />
      </div>
    </OutsideClickHandler>
  );
};

export default ResultItemInteractables;
