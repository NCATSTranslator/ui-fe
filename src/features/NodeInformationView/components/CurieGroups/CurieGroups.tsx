import { FC, Fragment, useMemo, useState } from "react";
import type { CurieEntry } from "@/features/ResultList/types/results.d";
import { CurieGroup, groupCuries } from "@/features/NodeInformationView/utils/curieGroups";
import AnnotationLink from "@/features/NodeInformationView/components/AnnotationLink/AnnotationLink";
import AnnotationList from "@/features/NodeInformationView/components/AnnotationList/AnnotationList";
import Button from "@/features/Core/components/Button/Button";
import styles from "./CurieGroups.module.scss";

// Identifiers shown per group before the rest are folded behind "More"
const COLLAPSED_ID_COUNT = 6;

const CurieGroupRow: FC<{ group: CurieGroup }> = ({ group }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const canExpand = group.entries.length > COLLAPSED_ID_COUNT;
  const visible = canExpand && !isExpanded ? group.entries.slice(0, COLLAPSED_ID_COUNT) : group.entries;

  return (
    <div className={styles.group}>
      <div className={styles.ids}>
        <p className={styles.idList}>
          {visible.map((entry, i) => (
            <Fragment key={entry.curie}>
              {i > 0 && ", "}
              {/* Linked when the backend could resolve a url for the identifier */}
              {entry.url
                ? <AnnotationLink href={entry.url}>{entry.localId}</AnnotationLink>
                : <span>{entry.localId}</span>}
            </Fragment>
          ))}
          {canExpand && !isExpanded && "…"}
        </p>
        {canExpand && (
          <Button
            variant="textOnly"
            inline
            className={styles.toggle}
            aria-expanded={isExpanded}
            handleClick={() => setIsExpanded(expanded => !expanded)}
          >
            {isExpanded ? "Less" : "More"}
          </Button>
        )}
      </div>
      <span className={styles.label}>{group.label}</span>
    </div>
  );
};

/**
 * A node's identifiers, one row per naming authority. An empty list renders nothing.
 */
const CurieGroups: FC<{ entries: CurieEntry[] }> = ({ entries }) => {
  const groups = useMemo(() => groupCuries(entries), [entries]);
  if (groups.length === 0) return null;

  return (
    <AnnotationList
      items={groups.map(group => <CurieGroupRow key={group.prefix} group={group} />)}
    />
  );
};

export default CurieGroups;
