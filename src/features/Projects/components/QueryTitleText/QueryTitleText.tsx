import { FC } from "react";
import styles from "./QueryTitleText.module.scss";
import { joinClasses } from "@/features/Core/utils/classHelpers";
import { getHighlightedTitlePieces, QueryTitleSegment } from "@/features/Projects/utils/queryTitleUtils";

interface QueryTitleTextProps {
  searchTerm?: string;
  segments: QueryTitleSegment[];
}

/**
 * Renders a segmented query title with its search term matches highlighted,
 * mirroring the markup of react-highlight-words so existing title styles apply.
 * Only the terms read as bold; the connecting text is rendered at normal weight.
 */
const QueryTitleText: FC<QueryTitleTextProps> = ({ searchTerm, segments }) => (
  <span>
    {getHighlightedTitlePieces(segments, searchTerm).map((piece, i) => {
      const Piece = piece.isMatch ? 'mark' : 'span';
      return (
        <Piece key={i} className={joinClasses(piece.isMatch && 'highlight', !piece.isTerm && styles.connector)}>
          {piece.text}
        </Piece>
      );
    })}
  </span>
);

export default QueryTitleText;
