import { FC } from "react";
import Bookmark from "@/assets/icons/navigation/Bookmark/Bookmark.svg?react";
import BookmarkFilled from "@/assets/icons/navigation/Bookmark/Filled Bookmark.svg?react";
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';
import Button from "@/features/Core/components/Button/Button";
import LoginPrompt from "@/features/ResultItem/components/ResultItemInteractables/LoginPrompt";
import styles from './ResultItemInteractables.module.scss';

interface BookmarkButtonProps {
  /** Bookmarking needs a signed-in user; without one the button explains why instead of acting. */
  hasUser: boolean;
  isPathfinder: boolean;
  isBookmarked: boolean;
  onBookmarkClick: () => Promise<string | number | false | null>;
  nameStringNoApostrophes: string;
}

const BookmarkButton: FC<BookmarkButtonProps> = ({
  hasUser,
  isPathfinder,
  isBookmarked,
  onBookmarkClick,
  nameStringNoApostrophes
}) => {
  if (isPathfinder) return null;

  const loggedInTooltip = isBookmarked
    ? <>Remove this bookmark.</>
    : <>Bookmark this result to review it later.</>;
  const tooltipContent = hasUser ? loggedInTooltip : <LoginPrompt action="bookmark this result" />;

  return (
    // aria-disabled rather than disabled, so the tooltip can still explain why.
    <Button
      className={`${styles.icon} ${styles.bookmarkIcon} ${hasUser && isBookmarked ? styles.filled : ''}`}
      handleClick={hasUser ? onBookmarkClick : undefined}
      aria-disabled={!hasUser}
      dataTooltipId={`bookmark-tooltip-${nameStringNoApostrophes}`}
      variant="secondary"
      small
    >
      <BookmarkFilled 
        className={styles.bookmarkFilledSVG}
        data-result-name={nameStringNoApostrophes}
        aria-describedby={`bookmark-tooltip-${nameStringNoApostrophes}`} 
      />
      <Bookmark 
        data-result-name={nameStringNoApostrophes}
        aria-describedby={`bookmark-tooltip-${nameStringNoApostrophes}`} 
      />
      <Tooltip id={`bookmark-tooltip-${nameStringNoApostrophes}`}>
        <span className={styles.tooltip}>{tooltipContent}</span>
      </Tooltip>
      <span className={styles.label}>Bookmark</span>
    </Button>
  );
};

export default BookmarkButton; 