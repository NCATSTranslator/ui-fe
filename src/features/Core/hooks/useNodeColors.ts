import { useCallback, type CSSProperties } from 'react';
import { useSelector } from 'react-redux';
import type { GraphNodeColorRenderer } from 'translator-graph-view';
import { currentColorModeEnabled } from '@/features/Core/slices/colorModeSlice';
import { getNodeColors, getNodeColorStyle } from '@/features/Core/utils/nodeColors';

/** True when nodes should be colored by their biolink type. */
export const useColorModeEnabled = (): boolean => useSelector(currentColorModeEnabled);

/**
 * Color renderer for translator-graph-view, or undefined while color mode is
 * off so the library keeps its own default node background.
 */
export const useGraphNodeColor = (): GraphNodeColorRenderer | undefined => {
  const enabled = useColorModeEnabled();
  const getColor = useCallback<GraphNodeColorRenderer>((type) => getNodeColors(type), []);
  return enabled ? getColor : undefined;
};

/**
 * Inline style for a node rendered by this app rather than the graph library.
 * It sets the `--node-bg`, `--node-bg-hover`, `--node-bg-seen`, and
 * `--node-bg-seen-hover` CSS variables; the stylesheet decides which one shows.
 * Undefined while color mode is off, so the stylesheet defaults apply.
 */
export const useNodeColorStyle = (type: string | undefined | null): CSSProperties | undefined => {
  const enabled = useColorModeEnabled();
  return enabled ? getNodeColorStyle(type) : undefined;
};
