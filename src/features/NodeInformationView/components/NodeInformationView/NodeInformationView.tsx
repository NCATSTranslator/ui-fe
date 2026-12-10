import { CSSProperties, FC } from "react";
import styles from "./NodeInformationView.module.scss";
import { getNodeIcon } from "@/features/Core/utils/entityLinks";
import { useNodeColors } from "@/features/Core/hooks/useNodeColors";
import { formatBiolinkEntity } from "@/features/Core/utils/stringFormatters";
import { joinClasses } from "@/features/Core/utils/classHelpers";
import NodeViewSkeleton from "@/features/NodeInformationView/components/NodeViewSkeleton/NodeViewSkeleton";
import ViewNotFound from "@/features/Navigation/components/ViewNotFound/ViewNotFound";
import SafeHtmlHighlighter from "@/features/Core/components/SafeHtmlHighlighter/SafeHtmlHighlighter";
import ViewTopBar from "@/features/Navigation/components/ViewTopBar/ViewTopBar";
import useNodeInformationView, { AnnotationField } from "@/features/NodeInformationView/hooks/useNodeInformationView";
import { getBiolinkSource, OBJECT_TYPE_SECTION_KEY } from "@/features/NodeInformationView/utils/utilities";
import AnnotationText from "@/features/NodeInformationView/components/AnnotationText/AnnotationText";
import NodeInfoSection from "@/features/NodeInformationView/components/NodeInfoSection/NodeInfoSection";

const renderField = ({ key, heading, caption, content, sources }: AnnotationField) => (
  <NodeInfoSection key={key} heading={heading} caption={caption} sources={sources} sectionKey={key}>
    {content}
  </NodeInfoSection>
);

/**
 * Everything known about a node, in two columns. What the node is about sits on the left,
 * starting with its description, which is always shown so the column is never empty. How the
 * node is classified and identified sits on the right. Sections with nothing in them are left out.
 */
const NodeInformationView: FC = () => {
  const {
    viewState,
    nodeType,
    nodeName,
    geneFullName,
    nodeBiolinkLink,
    nodeTypeDefinition,
    layout,
    description,
  } = useNodeInformationView();
  const nodeColors = useNodeColors(nodeType);

  if (viewState.kind === 'skeleton') return <NodeViewSkeleton />;
  if (viewState.kind === 'not-found') {
    return <ViewNotFound entity={viewState.entity} id={viewState.id} />;
  }

  const hasSecondary = !!nodeType || layout.secondary.length > 0;

  return (
    <div className={styles.nodeInformationView}>
      <ViewTopBar/>
      <div className={styles.top}>
        <div
          className={styles.nodeName}
          // Left unset while color mode is off, so the stylesheet default applies.
          // eslint-disable-next-line no-restricted-syntax -- the color depends on the node's type at runtime, passed to the stylesheet as a CSS variable
          style={nodeColors ? { '--node-name-bg': nodeColors.background } as CSSProperties : undefined}
        >
          {getNodeIcon(nodeType || "")}
          <h1 className={styles.nodeTitle}>{nodeName}</h1>
        </div>
        {geneFullName && <p className={styles.nodeFullName}>{geneFullName}</p>}
      </div>
      <div className={joinClasses(styles.grid, hasSecondary && styles.split)}>
        <div className={styles.column}>
          <NodeInfoSection heading="Description" sources={description?.sources}>
            {
              description
                ? (
                  <AnnotationText>
                    <SafeHtmlHighlighter
                      htmlString={description.text}
                      searchWords={[]}
                      highlightClassName="highlight"
                    />
                  </AnnotationText>
                )
                : <AnnotationText muted>No description available.</AnnotationText>
            }
          </NodeInfoSection>
          {layout.primary.map(renderField)}
        </div>
        {
          hasSecondary &&
          <div className={joinClasses(styles.column, styles.secondary)}>
            {
              nodeType &&
              <NodeInfoSection
                heading={formatBiolinkEntity(nodeType)}
                caption="Object Type"
                sources={[getBiolinkSource(nodeBiolinkLink)]}
                sectionKey={OBJECT_TYPE_SECTION_KEY}
              >
                {nodeTypeDefinition && <AnnotationText>{nodeTypeDefinition}</AnnotationText>}
              </NodeInfoSection>
            }
            {layout.secondary.map(renderField)}
          </div>
        }
      </div>
    </div>
  );
};

export default NodeInformationView;
