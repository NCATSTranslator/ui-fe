import { FC } from "react";
import ReactPaginate from 'react-paginate';
import Select from "@/features/Core/components/Select/Select";
import ChevLeft from '@/assets/icons/directional/Chevron/Chevron Left.svg?react';
import ChevRight from '@/assets/icons/directional/Chevron/Chevron Right.svg?react';
import { joinClasses } from '@/features/Core/utils/classHelpers';
import styles from './PaginationBar.module.scss';

interface PaginationBarProps {
  className?: string;
  currentPage: number;
  /** Caption shown beside the per-page dropdown, e.g. "Results per Page". */
  label: string;
  onPageChange: (event: { selected: number }) => void;
  onPerPageChange: (perPage: number) => void;
  pageCount: number;
  perPage: number;
  perPageOptions: number[];
}

/** A per-page dropdown on the left with right-aligned page numbers. */
const PaginationBar: FC<PaginationBarProps> = ({
  className,
  currentPage,
  label,
  onPageChange,
  onPerPageChange,
  pageCount,
  perPage,
  perPageOptions }) => {

  return(
    <div className={joinClasses(styles.pagination, className)}>
      <div className={styles.perPageContainer}>
        <p className={joinClasses("caption", styles.perPageLabel)}>{label}</p>
        <Select
          label=""
          name={label}
          handleChange={(value) => onPerPageChange(typeof value === 'string' ? parseInt(value) : value)}
          noanimate
          className={styles.perPage}
          value={perPage}
          >
          {perPageOptions.map((option) => <option value={option} key={option}>{option}</option>)}
        </Select>
      </div>
      <ReactPaginate
        breakLabel="..."
        nextLabel={<ChevRight/>}
        previousLabel={<ChevLeft/>}
        onPageChange={onPageChange}
        pageRangeDisplayed={4}
        marginPagesDisplayed={1}
        pageCount={pageCount}
        renderOnZeroPageCount={null}
        className={`pageNums ${styles.pageNums}`}
        pageClassName='pageNum'
        activeClassName='current'
        previousLinkClassName='button'
        nextLinkClassName='button'
        disabledLinkClassName='disabled'
        forcePage={currentPage}
      />
    </div>
  )
}

export default PaginationBar;
