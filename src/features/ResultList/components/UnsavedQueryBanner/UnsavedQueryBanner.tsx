import { FC, useState } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import styles from './UnsavedQueryBanner.module.scss';
import Banner from '@/features/Core/components/Banner/Banner';
import CloseIcon from '@/assets/icons/buttons/Close/Close.svg?react';
import { currentUser } from '@/features/UserAuth/slices/userSlice';
import { getFormattedLoginURL } from '@/features/UserAuth/utils/userApi';
import { joinClasses } from '@/features/Core/utils/classHelpers';

export const UNSAVED_QUERY_BANNER_DISMISSED_KEY = 'unsavedQueryBannerDismissed';

// Storage can be unavailable (private browsing, blocked site data); the banner then simply reappears.
const readDismissed = (): boolean => {
  try {
    return sessionStorage.getItem(UNSAVED_QUERY_BANNER_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
};

const storeDismissed = (): void => {
  try {
    sessionStorage.setItem(UNSAVED_QUERY_BANNER_DISMISSED_KEY, 'true');
  } catch {
    // Dismissal still holds for this page through component state.
  }
};

interface UnsavedQueryBannerProps {
  /** Whether the visitor can dismiss the banner. A banner that can't be dismissed also ignores an earlier dismissal. */
  dismissible?: boolean;
  /** Positions the banner, which has no margin of its own. */
  className?: string;
}

/**
 * Tells a visitor who is not logged in that the query they are viewing is not being saved to an
 * account. Logging in returns them to this results page, where the query is copied into their
 * query history. Dismissing it hides it for the rest of the browser tab's session.
 */
const UnsavedQueryBanner: FC<UnsavedQueryBannerProps> = ({ dismissible = true, className }) => {
  const user = useSelector(currentUser);
  const location = useLocation();
  const [dismissed, setDismissed] = useState<boolean>(readDismissed);

  // undefined means the login state is still loading; only a known logged-out visitor sees the banner.
  if (user !== null || (dismissible && dismissed))
    return null;

  const handleDismiss = () => {
    storeDismissed();
    setDismissed(true);
  };

  return (
    <Banner
      className={joinClasses(styles.unsavedQueryBanner, className)}
      action={dismissible &&
        <button
          type="button"
          className={styles.dismiss}
          aria-label="Dismiss"
          onClick={handleDismiss}
        >
          <CloseIcon />
        </button>
      }
    >
      You're not logged in, so this query won't be saved to your Query History. <a href={getFormattedLoginURL(location)} className={styles.link}>Logging in</a> will save it automatically and allow you to add bookmarks and notes.
    </Banner>
  );
};

export default UnsavedQueryBanner;
