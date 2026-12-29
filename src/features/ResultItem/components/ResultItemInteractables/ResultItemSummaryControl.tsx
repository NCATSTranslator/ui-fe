import { FC, SyntheticEvent, useCallback, useState } from "react";
import { createPortal } from "react-dom";
import SummaryButton from "@/features/ResultItem/components/ResultItemInteractables/SummaryButton";
import ResultItemSummaryModal from "@/features/ResultItem/components/ResultItemSummaryModal/ResultItemSummaryModal";
import { useStreamingSummaryState, useSummaryEndpoint } from "@/features/ResultItem/hooks/resultSummaryHooks";
import { Result, ResultSet } from "@/features/ResultList/types/results";

interface ResultItemSummaryControlProps {
  hasUser: boolean;
  nameString: string;
  result: Result;
  resultSet: ResultSet | null;
}

// React events bubble through a portal to the component that rendered it, so without this the
// row would start a canvas drag when text in the modal is selected, and open its own context
// menu on a right click there.
const stopPropagation = (e: SyntheticEvent) => e.stopPropagation();

/** The summary button of a result row, with the modal it opens. */
const ResultItemSummaryControl: FC<ResultItemSummaryControlProps> = ({ hasUser, nameString, result, resultSet }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const endpoint = useSummaryEndpoint();
  const summary = useStreamingSummaryState({ resultSet, result, endpoint });
  const { generate, cancelStream } = summary;

  const handleOpen = useCallback(() => {
    setIsModalOpen(true);
    generate();
  }, [generate]);

  const handleClose = useCallback(() => {
    setIsModalOpen(false);
    cancelStream();
  }, [cancelStream]);

  return (
    <>
      <SummaryButton
        hasUser={hasUser}
        hasCachedSummary={summary.hasCached}
        onGenerateSummary={handleOpen}
        nameString={nameString}
      />
      {/*
        Portaled out of the row: the buttons' container is hidden and repositioned at narrow widths.
        Mounted only while open, so a list of rows does not carry a hidden modal each.
      */}
      {isModalOpen && createPortal(
        <div onPointerDown={stopPropagation} onContextMenu={stopPropagation}>
          <ResultItemSummaryModal
            isOpen
            onClose={handleClose}
            resultName={nameString}
            summary={summary}
          />
        </div>,
        document.body
      )}
    </>
  );
};

export default ResultItemSummaryControl;
