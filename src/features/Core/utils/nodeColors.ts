/**
 * Node color mode: background colors assigned by a node's biolink type.
 *
 * Every biolink type the app renders collapses into one of six buckets. Bucket
 * assignments live in biolinkTypeRegistry.ts alongside icon mappings.
 */

import type { CSSProperties } from 'react';
import {
  getRegistryEntry,
  type NodeColorBucket,
} from '@/features/Core/utils/biolinkTypeRegistry';

export type { NodeColorBucket };

export interface NodeColors {
  /** Resting background color. */
  background: string;
  /** Background color while hovered. */
  hoverBackground: string;
  /** Resting background color once the node has been seen. */
  seenBackground: string;
  /** Background color while a seen node is hovered. */
  seenHoverBackground: string;
}

/** Palette choice for the `other` bucket while color mode is on. */
const OTHER_BACKGROUND = '#C1C0D1';

/**
 * Labels and icons stay near-black ($black / #202124). Every background below
 * clears WCAG AA against that foreground: resting, hovered, seen, and seen
 * while hovered.
 */
export const NODE_COLORS: Record<NodeColorBucket, NodeColors> = {
  disease: {
    background: '#F08CB9',
    hoverBackground: '#D17CA3',
    seenBackground: '#FCE8F1',
    seenHoverBackground: '#DBCAD2',
  },
  drugChemical: {
    background: '#EECC74',
    hoverBackground: '#CFB268',
    seenBackground: '#FCF5E3',
    seenHoverBackground: '#DBD5C6',
  },
  biologicalProcess: {
    background: '#94E0AF',
    hoverBackground: '#83C39A',
    seenBackground: '#EAF9EF',
    seenHoverBackground: '#CCD9D1',
  },
  geneProtein: {
    background: '#8CC8F0',
    hoverBackground: '#7CAFD1',
    seenBackground: '#E8F4FC',
    seenHoverBackground: '#CAD4DC',
  },
  phenotype: {
    background: '#DE82E8',
    hoverBackground: '#C273CB',
    seenBackground: '#F8E6FA',
    seenHoverBackground: '#D8C8DA',
  },
  other: {
    background: OTHER_BACKGROUND,
    hoverBackground: '#A9A8B7',
    seenBackground: '#F3F2F6',
    seenHoverBackground: '#D3D3D7',
  },
};

/**
 * Resolves a single biolink type to its color bucket. Accepts prefixed
 * (`biolink:Drug`), bare (`Drug`), and the lowercase `phenotype` alias the
 * icon map also carries.
 */
export const getNodeColorBucket = (type: string | undefined | null): NodeColorBucket =>
  getRegistryEntry(type)?.colorBucket ?? 'other';

/**
 * Colors for a node's type. Uses the primary type only, matching both the icon
 * lookup and translator-graph-view's own primary-type handling, so a node's
 * icon and color never disagree.
 */
export const getNodeColors = (type: string | undefined | null): NodeColors =>
  NODE_COLORS[getNodeColorBucket(type)];

const toColorStyle = (colors: NodeColors): CSSProperties => ({
  '--node-bg': colors.background,
  '--node-bg-hover': colors.hoverBackground,
  '--node-bg-seen': colors.seenBackground,
  '--node-bg-seen-hover': colors.seenHoverBackground,
} as CSSProperties);

/**
 * Each bucket's colors as the `--node-bg*` CSS variables stylesheets read.
 * Built once so every node of a bucket shares one stable style object.
 */
export const NODE_COLOR_STYLES: Record<NodeColorBucket, CSSProperties> = {
  disease: toColorStyle(NODE_COLORS.disease),
  drugChemical: toColorStyle(NODE_COLORS.drugChemical),
  biologicalProcess: toColorStyle(NODE_COLORS.biologicalProcess),
  geneProtein: toColorStyle(NODE_COLORS.geneProtein),
  phenotype: toColorStyle(NODE_COLORS.phenotype),
  other: toColorStyle(NODE_COLORS.other),
};

/** Inline style carrying the `--node-bg*` variables for a node's type. */
export const getNodeColorStyle = (type: string | undefined | null): CSSProperties =>
  NODE_COLOR_STYLES[getNodeColorBucket(type)];
