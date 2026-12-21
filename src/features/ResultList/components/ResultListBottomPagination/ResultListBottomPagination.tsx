import { Dispatch, SetStateAction, FC } from "react";
import PaginationBar from "@/features/Core/components/PaginationBar/PaginationBar";

const RESULTS_PER_PAGE_OPTIONS = [5, 10, 20, 50];

interface ResultListBottomPaginationProps {
  className?: string;
  itemsPerPage: number;
  setItemsPerPage: Dispatch<SetStateAction<number>>;
  handlePageReset: (newItemsPerPage: number, resultsLength: number) => void;
  handlePageClick: (event: { selected: number}, newItemsPerPage?: number | false, resultsLength?: number, currentNumItemsPerPage?: number) => void;
  formattedResultsLength: number;
  pageCount: number;
  currentPage: number;
}

const ResultListBottomPagination: FC<ResultListBottomPaginationProps> = ({
  className,
  itemsPerPage,
  setItemsPerPage,
  handlePageReset,
  handlePageClick,
  formattedResultsLength,
  pageCount,
  currentPage }) => {

  return(
    <PaginationBar
      className={className}
      label="Results per Page"
      perPage={itemsPerPage}
      perPageOptions={RESULTS_PER_PAGE_OPTIONS}
      onPerPageChange={(newVal) => {
        setItemsPerPage(newVal);
        handlePageReset(newVal, formattedResultsLength);
      }}
      onPageChange={handlePageClick}
      pageCount={pageCount}
      currentPage={currentPage}
    />
  )
}

export default ResultListBottomPagination;
