import { FC } from "react";
import SummaryIcon from '@/assets/icons/buttons/SparklesEmpty.svg?react';
import SummaryFilledIcon from '@/assets/icons/buttons/SparklesFilled.svg?react';
import Tooltip from '@/features/Core/components/Tooltip/Tooltip';
import Button from "@/features/Core/components/Button/Button";
import LoginPrompt from "@/features/ResultItem/components/ResultItemInteractables/LoginPrompt";
import { sanitizeNameString } from "@/features/ResultItem/hooks/useResultItemInteractables";
import styles from './ResultItemInteractables.module.scss';

interface SummaryButtonProps {
  /** Summarization needs a signed-in user; without one the button explains why instead of acting. */
  hasUser: boolean;
  hasCachedSummary: boolean;
  onGenerateSummary: () => void;
  nameString: string;
}

const SummaryButton: FC<SummaryButtonProps> = ({
  hasUser,
  hasCachedSummary,
  onGenerateSummary,
  nameString
}) => {
  const nameStringNoApostrophes = sanitizeNameString(nameString);

  return (
    // aria-disabled rather than disabled, so the tooltip can still explain why.
    <Button
      className={styles.icon}
      variant="secondary"
      handleClick={hasUser ? onGenerateSummary : undefined}
      aria-disabled={!hasUser}
      dataTooltipId={`summary-tooltip-${nameStringNoApostrophes}`}
      small
    >
      {
        hasUser && hasCachedSummary ? (
          <SummaryFilledIcon
            aria-describedby={`summary-tooltip-${nameStringNoApostrophes}`}
          />
        ) : (
          <SummaryIcon
            aria-describedby={`summary-tooltip-${nameStringNoApostrophes}`}
          />
        )
      }
      <Tooltip id={`summary-tooltip-${nameStringNoApostrophes}`}>
        <span className={styles.tooltip}>
          {hasUser ? <>Generate a summary of this result.</> : <LoginPrompt action="generate a summary of this result" />}
        </span>
      </Tooltip>
      <span className={styles.label}>Summary</span>
    </Button>
  );
};

export default SummaryButton; 