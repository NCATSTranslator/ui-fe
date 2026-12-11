import { FC, ReactNode, useEffect, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { getQueryStatusById } from "@/features/ResultList/slices/queryStatusSlice";
import { capitalizeAllWords, getFormattedNodeDisplayName } from "@/features/Core/utils/stringFormatters";
import { getAnnotationSectionCaption, getAnnotationSectionHeading, getNodeBiolinkLink, getNodeInformationLayout, isEmptyAnnotationValue, renderList, renderValue, showsAnnotationSources } from "@/features/NodeInformationView/utils/utilities";
import { getClinicalPhase } from "@/features/NodeInformationView/utils/clinicalPhases";
import useNodeTypeDefinition from "@/features/NodeInformationView/hooks/useNodeTypeDefinition";
import ClinicalTrialsAnnotation from "@/features/NodeInformationView/components/ClinicalTrialsAnnotation/ClinicalTrialsAnnotation";
import AnnotationLink from "@/features/NodeInformationView/components/AnnotationLink/AnnotationLink";
import AnnotationText from "@/features/NodeInformationView/components/AnnotationText/AnnotationText";
import CurieGroups from "@/features/NodeInformationView/components/CurieGroups/CurieGroups";
import { useCanvasNodeEntity } from "@/features/Canvas/hooks/useCanvasEntityRoute";
import useCanvasEntityViewState from "@/features/Canvas/hooks/useCanvasEntityViewState";
import type { AnnotationSource, ChebiRole, CurieEntry, Indication, ResultNode } from "@/features/ResultList/types/results.d";
import { trackEvent } from '@/features/Analytics/utils/dataLayer';

interface AnnotationOverrideProps {
  value: unknown;
  nodeName: string;
  nodeType: string;
}

const ClinicalTrials: FC<AnnotationOverrideProps> = ({ value, nodeName, nodeType }) => (
  <ClinicalTrialsAnnotation nctIds={value as string[]} nodeName={nodeName} nodeType={nodeType ?? ""} />
);

// Annotation payloads come from external sources that can omit fields the types
// promise, so entries without a usable name are dropped rather than rendered.
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

const capitalizedList = (names: unknown[]): ReactNode =>
  renderList(names.filter(isNonEmptyString).map(name => capitalizeAllWords(name)));

const SynonymList: FC<AnnotationOverrideProps> = ({ value }) => (
  <>{capitalizedList(value as string[])}</>
);

const ChemicalSynonymList: FC<AnnotationOverrideProps> = ({ value }) => {
  const { commercial = [], generic = [] } = value as { commercial?: string[]; generic?: string[] };
  return <>{capitalizedList([...commercial, ...generic])}</>;
};

const ChemicalRoleList: FC<AnnotationOverrideProps> = ({ value }) => (
  <>{capitalizedList((value as ChebiRole[]).map(role => role?.name))}</>
);

const Indications: FC<AnnotationOverrideProps> = ({ value }) => (
  <>
    {renderList(
      (value as Indication[])
        .filter(indication => isNonEmptyString(indication?.name))
        .map((indication, i) => {
          const url = indication.urls?.[0];
          const name = capitalizeAllWords(indication.name);
          return url
            ? <AnnotationLink key={i} href={url}>{name}</AnnotationLink>
            : <span key={i}>{name}</span>;
        })
    )}
  </>
);

const CurieList: FC<AnnotationOverrideProps> = ({ value }) => (
  <CurieGroups entries={value as CurieEntry[]} />
);

// Annotations rendered outside the section list: descriptions in the Description section,
// the gene's full name directly under the node title.
const EXCLUDED_ANNOTATIONS = new Set(["descriptions", "gene.name"]);

const isExcludedAnnotation = (categoryKey: string, key: string): boolean =>
  EXCLUDED_ANNOTATIONS.has(key) || EXCLUDED_ANNOTATIONS.has(`${categoryKey}.${key}`);

/**
 * The gene's full name, which is displayed under the node title rather than as a section.
 */
const getGeneFullName = (node: ResultNode | null): string | null => {
  const fullName = node?.annotations?.gene?.name?.value;
  if (!isNonEmptyString(fullName)) return null;
  return capitalizeAllWords(fullName);
};

type NodeInformationViewState =
  | { kind: 'skeleton' }
  | { kind: 'not-found'; entity: string; id: string }
  | { kind: 'ready' };

const getNodeInformationViewState = (params: {
  showCanvasSkeleton: boolean;
  showCanvasNotFound: boolean;
  isCanvasOnlyMode: boolean;
  node: ResultNode | null;
  queryId?: string | null;
  resultSet: unknown;
  queryStatus: { isLoading?: boolean } | null | undefined;
  nodeId?: string;
}): NodeInformationViewState => {
  const missingNodeId = params.nodeId || "unknown";
  if (params.showCanvasSkeleton) return { kind: 'skeleton' };
  if (params.showCanvasNotFound) return { kind: 'not-found', entity: 'node', id: missingNodeId };
  if (params.isCanvasOnlyMode && !params.node) {
    return { kind: 'not-found', entity: 'node', id: missingNodeId };
  }
  if (!params.isCanvasOnlyMode) {
    if (!params.queryId) return { kind: 'not-found', entity: 'query', id: 'missing' };
    if (!params.resultSet && (!params.queryStatus || params.queryStatus.isLoading)) {
      return { kind: 'skeleton' };
    }
    if (!params.node) return { kind: 'not-found', entity: 'node', id: missingNodeId };
  }
  return { kind: 'ready' };
};

export interface AnnotationField {
  key: string;
  heading: string;
  /** A line of explanation shown under the heading. */
  caption?: string;
  content: ReactNode;
  sources: AnnotationSource[];
}

/**
 * What a builder contributes to its section. The heading and caption are only given when they
 * depend on the value; otherwise the section keeps the ones its key maps to.
 */
type AnnotationFieldBody = Pick<AnnotationField, "content"> & Partial<Pick<AnnotationField, "heading" | "caption">>;

type AnnotationFieldBuilder = (props: AnnotationOverrideProps) => AnnotationFieldBody | null;

/** A builder for a section whose content is a component and whose heading and caption are the defaults. */
const rendersWith = (Content: FC<AnnotationOverrideProps>): AnnotationFieldBuilder =>
  (props) => ({ content: <Content {...props} /> });

/**
 * Sections that are not rendered straight from their value, keyed by "category.key" using the
 * keys the backend emits. A builder returns null when the value gives it nothing to show, which
 * leaves the section out.
 */
const ANNOTATION_FIELD_BUILDERS: Record<string, AnnotationFieldBuilder> = {
  // The furthest phase the chemical has reached names the section
  "chemical.approval": ({ value }) => {
    const phase = getClinicalPhase(value);
    if (!phase) return null;
    return {
      heading: phase.heading,
      caption: phase.caption,
      content: <AnnotationText>{phase.description}</AnnotationText>,
    };
  },
  "chemical.clinical_trials": rendersWith(ClinicalTrials),
  "chemical.curies": rendersWith(CurieList),
  "chemical.indications": rendersWith(Indications),
  "chemical.otc_status": ({ value }) => {
    const label = (value as { label?: unknown } | null)?.label;
    return isNonEmptyString(label) ? { content: renderList([label]) } : null;
  },
  "chemical.roles": rendersWith(ChemicalRoleList),
  "chemical.synonyms": rendersWith(ChemicalSynonymList),
  "disease.clinical_trials": rendersWith(ClinicalTrials),
  "disease.curies": rendersWith(CurieList),
  "disease.synonyms": rendersWith(SynonymList),
  "gene.curies": rendersWith(CurieList),
};

const buildAnnotationField = (
  categoryKey: string,
  key: string,
  section: { value: unknown; metadata?: { sources?: AnnotationSource[] } },
  nodeName: string,
  nodeType: string | null,
): AnnotationField | null => {
  const fieldKey = `${categoryKey}.${key}`;
  const heading = getAnnotationSectionHeading(fieldKey, key);
  const caption = getAnnotationSectionCaption(fieldKey);
  const { value } = section;
  const sources = showsAnnotationSources(fieldKey) ? section.metadata?.sources ?? [] : [];
  const buildBody = ANNOTATION_FIELD_BUILDERS[fieldKey];
  if (buildBody) {
    const body = buildBody({ value, nodeName, nodeType: nodeType ?? "" });
    return body ? { key: fieldKey, heading, caption, sources, ...body } : null;
  }
  const content = renderValue(value);
  return content === null ? null : { key: fieldKey, heading, caption, content, sources };
};

const buildAnnotationFields = (
  node: ResultNode | null,
  nodeName: string,
  nodeType: string | null,
): AnnotationField[] => {
  if (!node?.annotations) return [];
  const fields: AnnotationField[] = [];
  for (const [categoryKey, category] of Object.entries(node.annotations)) {
    for (const [key, section] of Object.entries(category)) {
      if (isExcludedAnnotation(categoryKey, key) || section === null || section === undefined) continue;
      if (isEmptyAnnotationValue(section.value)) continue;
      const field = buildAnnotationField(categoryKey, key, section, nodeName, nodeType);
      if (field) fields.push(field);
    }
  }
  return fields;
};

interface NodeDescription {
  text: string;
  sources: AnnotationSource[];
}

const getNodeDescription = (node: ResultNode | null): NodeDescription | null => {
  if (!node?.annotations) return null;
  for (const key in node.annotations) {
    const annotation = node.annotations[key as keyof typeof node.annotations];
    const section = annotation.descriptions;
    const descriptions = section?.value;
    if (descriptions && descriptions.length > 0)
      return { text: descriptions[0], sources: section?.metadata?.sources ?? [] };
  }
  if (node.descriptions.length > 0) return { text: node.descriptions[0], sources: [] };
  return null;
};

const useNodeInformationView = () => {
  const { nodeId } = useParams();
  const { isCanvasOnlyMode, queryId, resultSet, query, resultNode: canvasNode } = useCanvasNodeEntity();
  const queryStatus = useSelector(getQueryStatusById(queryId));
  const resultNode = nodeId ? resultSet?.data?.nodes?.[nodeId] ?? null : null;
  const node: ResultNode | null = isCanvasOnlyMode ? canvasNode : resultNode;
  const nodeType = useMemo(() => node?.types[0] ?? null, [node?.types]);
  const nodeName = useMemo(
    () => getFormattedNodeDisplayName(node),
    [node],
  );
  const { data: nodeTypeDefinition } = useNodeTypeDefinition(nodeType);

  // Fire once per node, after the node resolves. The hook re-runs on every
  // annotation fetch and canvas state change, so a plain effect on mount would
  // both miss the CURIE and double count.
  const trackedNodeId = useRef<string | null>(null);
  useEffect(() => {
    if (!node || !nodeId || trackedNodeId.current === nodeId) return;
    trackedNodeId.current = nodeId;
    trackEvent('node_info_opened', {
      node_curie: node.curies?.[0],
      node_category: nodeType ?? undefined,
    });
  }, [node, nodeId, nodeType]);
  // The hook re-runs far more often than the node changes, and every run would otherwise hand
  // the view a fresh element tree for each section.
  const layout = useMemo(
    () => getNodeInformationLayout(buildAnnotationFields(node, nodeName ?? "", nodeType)),
    [node, nodeName, nodeType],
  );
  const { showCanvasSkeleton, showCanvasNotFound } = useCanvasEntityViewState({
    isCanvasOnlyMode,
    isLoading: query.isLoading,
    isError: query.isError,
    hasEntity: !!node,
  });

  return {
    viewState: getNodeInformationViewState({
      showCanvasSkeleton,
      showCanvasNotFound,
      isCanvasOnlyMode,
      node,
      queryId,
      resultSet,
      queryStatus,
      nodeId,
    }),
    nodeType,
    nodeName,
    geneFullName: getGeneFullName(node),
    nodeBiolinkLink: node ? getNodeBiolinkLink(node) : "https://biolink.github.io/biolink-model/",
    nodeTypeDefinition,
    layout,
    description: getNodeDescription(node),
  };
};

export default useNodeInformationView;
