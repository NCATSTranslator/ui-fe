import { FC } from "react";
import Modal from "@/features/Core/components/Modal/Modal";
import ResultSummary from "@/features/ResultItem/components/ResultSummary/ResultSummary";
import { StreamingSummary } from "@/features/ResultItem/hooks/resultSummaryHooks";
import styles from "./ResultItemSummaryModal.module.scss";

interface ResultItemSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Name of the result being summarized. */
  resultName: string;
  summary: StreamingSummary;
}

const ResultItemSummaryModal: FC<ResultItemSummaryModalProps> = ({ isOpen, onClose, resultName, summary }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    className={styles.window}
    containerClass={styles.container}
    innerClass={styles.inner}
  >
    <ResultSummary variant="modal" resultName={resultName} summary={summary} />
  </Modal>
);

export default ResultItemSummaryModal;
