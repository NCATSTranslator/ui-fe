import { FC } from 'react';
import styles from './FilteredOutBanner.module.scss';
import Banner from '@/features/Core/components/Banner/Banner';
import Button from '@/features/Core/components/Button/Button';
import { joinClasses } from '@/features/Core/utils/classHelpers';

interface FilteredOutBannerProps {
  message: string;
  onClearFilters: () => void;
  className?: string;
}

const FilteredOutBanner: FC<FilteredOutBannerProps> = ({ message, onClearFilters, className }) => {
  return (
    <Banner
      className={joinClasses(styles.filteredBanner, className)}
      action={
        <Button handleClick={onClearFilters} variant="textOnly" smallFont>
          Clear filters
        </Button>
      }
    >
      {message}
    </Banner>
  );
};

export default FilteredOutBanner;
