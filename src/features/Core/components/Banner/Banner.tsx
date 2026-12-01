import { FC, ReactNode } from 'react';
import styles from './Banner.module.scss';
import { joinClasses } from '@/features/Core/utils/classHelpers';

interface BannerProps {
  /** The banner's message. */
  children: ReactNode;
  /** Optional control shown at the end of the banner, e.g. a button. */
  action?: ReactNode;
  className?: string;
}

/**
 * An inline notice: a message with an optional action at its end. It has no margin of its own;
 * position it through `className`.
 */
const Banner: FC<BannerProps> = ({ children, action, className }) => {
  return (
    <div className={joinClasses(styles.banner, className)} role="status">
      <span className={styles.message}>{children}</span>
      {action}
    </div>
  );
};

export default Banner;
