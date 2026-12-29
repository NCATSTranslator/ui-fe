import { FC } from 'react';
import styles from './BetaTag.module.scss';
import { joinClasses } from '@/features/Core/utils/classHelpers';

interface BetaTagProps {
  heading?: string;
  /** Text of the tag itself. */
  label?: string;
  wrapperClassName?: string;
  tagClassName?: string;
}

const BetaTag: FC<BetaTagProps> = ({
  heading,
  label = 'Beta',
  wrapperClassName,
  tagClassName
}) => {
  const wrapperClassNames = joinClasses(styles.betaTag, wrapperClassName);
  const tagClassNames = joinClasses(styles.tag, tagClassName);
  return (
    <span className={wrapperClassNames}>{heading}<span className={tagClassNames}>{label}</span></span>
  );
};

export default BetaTag;