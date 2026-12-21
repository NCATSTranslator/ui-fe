import { FC, ReactNode } from "react";
import { joinClasses } from "@/features/Core/utils/classHelpers";
import styles from "./AnnotationText.module.scss";

interface AnnotationTextProps {
  /** Shown in a quieter colour, for text standing in for missing information. */
  muted?: boolean;
  children: ReactNode;
}

/**
 * A block of prose inside a section. Long text scrolls within the block.
 */
const AnnotationText: FC<AnnotationTextProps> = ({ muted = false, children }) => (
  <p className={joinClasses(styles.annotationText, muted && styles.muted)}>{children}</p>
);

export default AnnotationText;
