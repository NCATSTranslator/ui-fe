import { FC } from "react";
import Highlighter from "react-highlight-words";
import styles from "./CardTitleText.module.scss";
import QueryTitleText from "@/features/Projects/components/QueryTitleText/QueryTitleText";
import { QueryTitleSegment } from "@/features/Projects/utils/queryTitleUtils";

interface CardTitleTextProps {
  /** When true, no marker is shown for a search that matched something other than the title */
  ignoreTitleMatch?: boolean;
  searchTerm?: string;
  title: string;
  /** Optional breakdown of the title; when provided, only the term segments are bolded */
  titleSegments?: QueryTitleSegment[];
}

/**
 * Renders a card's title with its search term matches highlighted, plus a highlighted
 * asterisk when the card matched the search on something other than its title.
 */
const CardTitleText: FC<CardTitleTextProps> = ({ ignoreTitleMatch = false, searchTerm, title, titleSegments }) => {
  const titleMatches = title.toLowerCase().includes(searchTerm?.toLowerCase() || '');
  return (
    <>
      {titleSegments ? (
        <QueryTitleText segments={titleSegments} searchTerm={searchTerm} />
      ) : (
        <Highlighter
          highlightClassName="highlight"
          searchWords={searchTerm ? [searchTerm] : []}
          autoEscape={true}
          textToHighlight={title}
        />
      )}
      {
        searchTerm && !titleMatches && !ignoreTitleMatch && (
          <Highlighter
            highlightClassName="highlight"
            searchWords={['*']}
            autoEscape={true}
            textToHighlight=" *"
            className={styles.titleMatch}
          />
        )
      }
    </>
  );
};

export default CardTitleText;
