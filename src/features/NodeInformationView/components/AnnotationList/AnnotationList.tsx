import { FC, isValidElement, ReactNode } from "react";
import styles from "./AnnotationList.module.scss";

// An item's own key identifies its row, so a row that holds state keeps it when the list
// changes. Plain strings and unkeyed nodes have no stable id and fall back to their position.
const getItemKey = (item: ReactNode, index: number): string =>
  isValidElement(item) && item.key !== null ? `key:${item.key}` : `index:${index}`;

/**
 * Renders annotation items one per line.
 */
const AnnotationList: FC<{ items: ReactNode[] }> = ({ items }) => (
  <ul className={styles.annotationList}>
    {items.map((item, i) => <li key={getItemKey(item, i)}>{item}</li>)}
  </ul>
);

export default AnnotationList;
