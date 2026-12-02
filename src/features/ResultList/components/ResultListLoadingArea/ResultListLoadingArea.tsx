import styles from './ResultListLoadingArea.module.scss';
import LoadingBar from "@/features/Core/components/LoadingBar/LoadingBar"
import { useSelector } from "react-redux";
import { currentUser } from "@/features/UserAuth/slices/userSlice";
import { Link } from 'react-router-dom';
import UnsavedQueryBanner from "@/features/ResultList/components/UnsavedQueryBanner/UnsavedQueryBanner";

const IncrementalLoadingText = () => (
  <p className={styles.loadingText}>Translator results are loaded incrementally due to the complexity of our reasoning systems. As more results become available, you'll be prompted to refresh the page to view them. <span className="bold">Please note that refreshing the page may reorder the results.</span></p>
);

const NonLoggedInDisclaimerText = () => (
  <>
    <IncrementalLoadingText />
    <UnsavedQueryBanner dismissible={false} className={styles.unsavedBanner} />
  </>
);

const LoggedInDisclaimerText = () => (
  <>
    <IncrementalLoadingText />
    <p className={styles.loadingText}>While you wait for results to load, you can <Link to="/new-query">run another query</Link> or explore the results, bookmarks, and notes from your past queries in your <Link to="/projects">Projects</Link> or <Link to="/query-history">Query History</Link>.</p>
  </>
);

const ResultListLoadingArea = () => {
  const user = useSelector(currentUser);

  return (
    <LoadingBar
      useIcon
      disclaimerText={!!user ? <LoggedInDisclaimerText /> : <NonLoggedInDisclaimerText />}
    />
  )
}

export default ResultListLoadingArea;
