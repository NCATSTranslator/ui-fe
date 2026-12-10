import { FC, ReactNode, useId, useMemo } from "react";
import { AnnotationSource } from "@/features/ResultList/types/results";
import { getAnnotationSourceLabel } from "@/features/NodeInformationView/utils/utilities";
import AnnotationLink from "@/features/NodeInformationView/components/AnnotationLink/AnnotationLink";
import styles from "./NodeInfoSection.module.scss";

interface SourceLinksProps {
  sources: AnnotationSource[] | undefined;
  // Section key used to look up a sourceLabel override; omitted for sections without one.
  sectionKey?: string;
}

/**
 * Renders the linkouts for a section's sources. Duplicate and url-less sources
 * are dropped, and nothing is rendered when none remain.
 */
const SourceLinks: FC<SourceLinksProps> = ({ sources, sectionKey }) => {
  const links = useMemo(() => {
    const seen = new Set<string>();
    return (sources ?? []).filter(source => {
      if(!source?.url || seen.has(source.url)) return false;
      seen.add(source.url);
      return true;
    });
  }, [sources]);

  if(links.length === 0) return null;

  return (
    <div className={styles.sourceLinks}>
      {
        links.map(source => (
          <AnnotationLink key={source.url} href={source.url}>{getAnnotationSourceLabel(source, sectionKey)}</AnnotationLink>
        ))
      }
    </div>
  );
};

interface NodeInfoSectionProps {
  heading: string;
  /** A line of explanation shown under the heading. */
  caption?: string;
  /** Sources to link out to under the section's content. */
  sources?: AnnotationSource[];
  // Section key used to look up a sourceLabel override; omitted for sections without one.
  sectionKey?: string;
  children: ReactNode;
}

/**
 * One block of the node information view: a heading, an optional caption, the
 * section's content, and links to where the content came from.
 */
const NodeInfoSection: FC<NodeInfoSectionProps> = ({ heading, caption, sources, sectionKey, children }) => {
  const headingId = useId();

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>{heading}</h2>
        {caption && <p className={styles.caption}>{caption}</p>}
      </div>
      {children}
      <SourceLinks sources={sources} sectionKey={sectionKey} />
    </section>
  );
};

export default NodeInfoSection;
