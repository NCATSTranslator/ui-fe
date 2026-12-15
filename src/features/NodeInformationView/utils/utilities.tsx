import { ReactNode } from "react";
import { AnnotationSource, ResultNode } from "@/features/ResultList/types/results";
import AnnotationList from "@/features/NodeInformationView/components/AnnotationList/AnnotationList";
import { capitalizeAllWords } from "@/features/Core/utils/stringFormatters";
import { isBiolinkGeneCategory } from "@/features/Query/utils/biolinkCategories";

export const formatLabel = (key: string): string =>
  key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

/**
 * Renders a list of annotation items one per line. An empty list renders nothing.
 */
export const renderList = (items: ReactNode[]): ReactNode =>
  items.length === 0 ? null : <AnnotationList items={items} />;

/**
 * Determines whether an annotation value has nothing worth displaying, so the
 * caller can skip the section entirely rather than render an empty label.
 * Numbers are never empty, so falsy-but-meaningful values like 0 are preserved.
 */
export const isEmptyAnnotationValue = (value: unknown): boolean => {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "string") return value.trim() === "";
  if (typeof value === "object") return Object.values(value).flat().length === 0;
  return false;
};

const renderArrayValue = (value: unknown[]): ReactNode => {
  if (value.length === 0) return null;
  if (typeof value[0] === "string") return renderList(value.filter(v => typeof v === "string"));
  if (typeof value[0] !== "object" || value[0] === null) return null;
  const nodes = value.map((raw, i) => {
    const item = raw as { url?: string; title?: ReactNode; name?: ReactNode };
    if ("url" in item && "title" in item) {
      return <a key={i} href={item.url} target="_blank" rel="noreferrer">{item.title}</a>;
    }
    if ("name" in item) return item.name;
    return JSON.stringify(item);
  });
  return renderList(nodes);
};

export const renderValue = (value: unknown): ReactNode => {
  // A lone value is shown as a one-row list so it matches the sections beside it
  if (typeof value === "string") return renderList([value]);
  if (typeof value === "number") return renderList([String(value)]);
  if (Array.isArray(value)) return renderArrayValue(value);
  if (typeof value !== "object" || value === null) return null;
  const entries = Object.values(value).flat().filter(Boolean);
  if (entries.length === 0) return null;
  if (entries.every(e => typeof e === "string")) return renderList(entries as string[]);
  return null;
};

const getHostname = (url: string): string | null => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

/**
 * Display order for the left column's sections, as "category.key" using the keys the backend
 * emits. Sections named in neither column's list also go in the left column, after these.
 */
const _PRIMARY_SECTION_ORDER: string[] = [
  "chemical.indications",
  "chemical.synonyms",
  "disease.synonyms",
  "gene.species",
  "gene.tdl",
  "chemical.clinical_trials",
  "disease.clinical_trials",
];

/**
 * The sections shown in the right column, in display order.
 */
const _SECONDARY_SECTION_ORDER: string[] = [
  "chemical.roles",
  "chemical.approval",
  "chemical.otc_status",
  "chemical.curies",
  "gene.curies",
  "disease.curies",
];

/** Display order across both columns: left-column sections, then right-column ones. */
const _ANNOTATION_SECTION_ORDER: string[] = [..._PRIMARY_SECTION_ORDER, ..._SECONDARY_SECTION_ORDER];

/**
 * Orders annotation fields by _ANNOTATION_SECTION_ORDER. Fields whose key is
 * not listed keep their relative order and follow the listed ones.
 */
export const sortAnnotationFields = <T extends { key: string }>(
  fields: T[],
  order: string[] = _ANNOTATION_SECTION_ORDER,
): T[] => {
  const rank = (field: T): number => {
    const index = order.indexOf(field.key);
    return index === -1 ? order.length : index;
  };
  return fields
    .map((field, i) => ({ field, i }))
    .sort((a, b) => rank(a.field) - rank(b.field) || a.i - b.i)
    .map(({ field }) => field);
};

/**
 * Frontend overrides for how one annotation section is presented.
 */
export interface AnnotationSectionOverride {
  heading?: string;
  /** A line of explanation shown under the heading. */
  caption?: string;
  sourceLabel?: string;
  /** Whether the section links out to its sources. Sections do not unless this is set. */
  showSources?: boolean;
}

/** Key of the frontend-built Object Type section, which is not an annotation. */
export const OBJECT_TYPE_SECTION_KEY = "object_type";

const CLINICAL_TRIALS_CAPTION = "These clinical trials may not directly correspond to your query.";

/**
 * Per-section heading, caption, and source link overrides, keyed by "category.key" using the
 * keys the backend emits.
 */
export const _ANNOTATION_SECTION_OVERRIDES: Record<string, AnnotationSectionOverride> = {
  "chemical.roles": {
    heading: "Chemical Classifications"
  },
  "chemical.indications": {
    caption: "This drug has been indicated for application with the following conditions:"
  },
  "chemical.clinical_trials": {
    caption: CLINICAL_TRIALS_CAPTION
  },
  "disease.clinical_trials": {
    caption: CLINICAL_TRIALS_CAPTION
  },
  "chemical.otc_status": {
    heading: "Availability"
  },
  "chemical.curies": {
    heading: "IDs"
  },
  "disease.curies": {
    heading: "IDs"
  },
  "gene.curies": {
    heading: "IDs"
  },
  "gene.tdl": {
    heading: "Target Development Level",
    sourceLabel: "Learn more about Target Development Levels",
    showSources: true
  },
  [OBJECT_TYPE_SECTION_KEY]: {
    sourceLabel: "Learn more about the Biolink Model"
  },
};

/**
 * The heading for an annotation section.
 */
export const getAnnotationSectionHeading = (
  sectionKey: string,
  key: string,
  overrides: Record<string, AnnotationSectionOverride> = _ANNOTATION_SECTION_OVERRIDES,
): string => overrides[sectionKey]?.heading ?? formatLabel(key);

/**
 * The line of explanation under an annotation section's heading, if it has one.
 */
export const getAnnotationSectionCaption = (
  sectionKey: string,
  overrides: Record<string, AnnotationSectionOverride> = _ANNOTATION_SECTION_OVERRIDES,
): string | undefined => overrides[sectionKey]?.caption;

/**
 * Whether an annotation section links out to its sources.
 */
export const showsAnnotationSources = (
  sectionKey: string,
  overrides: Record<string, AnnotationSectionOverride> = _ANNOTATION_SECTION_OVERRIDES,
): boolean => overrides[sectionKey]?.showSources === true;

/** The annotation sections each column of the view shows, top to bottom. */
export interface NodeInformationLayout<T> {
  primary: T[];
  secondary: T[];
}

/**
 * Decides which column each annotation section goes in and in what order. Sections named in
 * secondaryOrder go in the right column; every other section goes in the left one.
 */
export const getNodeInformationLayout = <T extends { key: string }>(
  fields: T[],
  primaryOrder: string[] = _PRIMARY_SECTION_ORDER,
  secondaryOrder: string[] = _SECONDARY_SECTION_ORDER,
): NodeInformationLayout<T> => {
  const primary: T[] = [];
  const secondary: T[] = [];
  for (const field of fields) {
    (secondaryOrder.includes(field.key) ? secondary : primary).push(field);
  }
  return {
    primary: sortAnnotationFields(primary, primaryOrder),
    secondary: sortAnnotationFields(secondary, secondaryOrder),
  };
};

/**
 * The user-facing label for an annotation source linkout.
 */
export const getAnnotationSourceLabel = (
  source: AnnotationSource,
  sectionKey?: string,
  overrides: Record<string, AnnotationSectionOverride> = _ANNOTATION_SECTION_OVERRIDES,
): string => {
  const override = sectionKey ? overrides[sectionKey]?.sourceLabel : undefined;
  if (override) return override;
  const name = source.name || getHostname(source.url);
  return name ? `Learn more on ${name}` : source.url;
};

/**
 * Get the Biolink Model link for a node
 * @param node - The node to get the link for
 * @returns The Biolink Model link for the node
 */
export const getNodeBiolinkLink = (node: ResultNode): string => {
  const nodeType = node.types[0].replace('biolink:', '');
  return `https://biolink.github.io/biolink-model/${nodeType}`;
};

/**
 * The Biolink Model source for the Object Type section. It is built on the
 * frontend since it is not constructed directly from the annotations.
 */
export const getBiolinkSource = (url: string): AnnotationSource => ({
  id: "biolink",
  name: "Biolink Model",
  url,
});

/**
 * Annotation payloads come from external sources that can omit fields the types
 * promise, so entries without a usable string are dropped rather than rendered.
 */
export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

/**
 * The gene's full name, which is displayed under the node title rather than as a section.
 * Only gene and protein nodes have one: the backend can fill the gene name annotation for
 * other node types (e.g. phenotypes) with the node's own name, which would repeat the title.
 */
export const getGeneFullName = (node: ResultNode | null): string | null => {
  if (!node?.types?.some(isBiolinkGeneCategory)) return null;
  const fullName = node.annotations?.gene?.name?.value;
  if (!isNonEmptyString(fullName)) return null;
  return capitalizeAllWords(fullName);
};
