import { FC } from "react";
import Notes from "@/assets/icons/buttons/Notes/Notes.svg?react"
import NotesFilled from "@/assets/icons/buttons/Notes/Filled Notes.svg?react"
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';
import Button from "@/features/Core/components/Button/Button";
import LoginPrompt from "@/features/ResultItem/components/ResultItemInteractables/LoginPrompt";
import styles from './ResultItemInteractables.module.scss';

interface NotesButtonProps {
  /** Notes need a signed-in user; without one the button explains why instead of acting. */
  hasUser: boolean;
  isPathfinder: boolean;
  hasNotes: boolean;
  onNotesClick: () => Promise<void>;
  nameStringNoApostrophes: string;
}

const NotesButton: FC<NotesButtonProps> = ({
  hasUser,
  isPathfinder,
  hasNotes,
  onNotesClick,
  nameStringNoApostrophes
}) => {
  if (isPathfinder) return null;

  return (
    // aria-disabled rather than disabled, so the tooltip can still explain why.
    <Button
      className={`${styles.icon} ${styles.notesIcon} ${hasUser && hasNotes ? styles.filled : ''}`}
      handleClick={hasUser ? onNotesClick : undefined}
      aria-disabled={!hasUser}
      dataTooltipId={`notes-tooltip-${nameStringNoApostrophes}`}
      variant="secondary"
      small
    >
      <NotesFilled 
        className={styles.notesFilledSVG}
        data-result-name={nameStringNoApostrophes}
        aria-describedby={`notes-tooltip-${nameStringNoApostrophes}`}
      />
      <Notes 
        className='note-icon'
        data-result-name={nameStringNoApostrophes}
        aria-describedby={`notes-tooltip-${nameStringNoApostrophes}`}
      />
      <Tooltip id={`notes-tooltip-${nameStringNoApostrophes}`}>
        <span className={styles.tooltip}>
          {hasUser ? <>Add your own custom notes to this result.</> : <LoginPrompt action="add notes to this result" />}
        </span>
      </Tooltip>
      <span className={styles.label}>Notes</span>
    </Button>
  );
};

export default NotesButton; 