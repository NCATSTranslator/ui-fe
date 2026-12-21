import { describe, it, expect } from 'vitest';
import { isBackendCanvasGraph, isCanvasEdgeDetail } from '@/features/Canvas/types/checkers';
import { makeBackendCanvasEdge, makeBackendCanvasNode } from '@/features/Canvas/utils/canvasTestFixtures';

describe('isBackendCanvasGraph', () => {
  const graph = {
    nodes: [makeBackendCanvasNode(1, 'n1'), makeBackendCanvasNode(2, 'n2')],
    edges: [makeBackendCanvasEdge(3, 'e1', 1, 2)],
    tags: null,
  };

  it('accepts a graph whose entities carry canvas entity ids', () => {
    expect(isBackendCanvasGraph(graph)).toBe(true);
  });

  it('accepts entities with only user data, whose ref is null', () => {
    const userOnly = makeBackendCanvasNode(4, 'unused', { ref: null, data_id: null, user_data_id: 9 });
    expect(isBackendCanvasGraph({ ...graph, nodes: [...graph.nodes, userOnly] })).toBe(true);
  });

  it('rejects the pre-refactor shape that keyed entities by data_id only', () => {
    const legacyNode: Record<string, unknown> = { ...makeBackendCanvasNode(1, 'n1') };
    delete legacyNode.id;
    expect(isBackendCanvasGraph({ ...graph, nodes: [legacyNode] })).toBe(false);
  });

  it('rejects an edge without numeric endpoints', () => {
    const edge: Record<string, unknown> = { ...makeBackendCanvasEdge(3, 'e1', 1, 2), subject_id: '1' };
    expect(isBackendCanvasGraph({ ...graph, edges: [edge] })).toBe(false);
  });
});

describe('isCanvasEdgeDetail', () => {
  const detail = {
    id: 'e1',
    aras: ['infores:ara'],
    is_root: true,
    knowledge_level: 'trusted',
    description: null,
    subject: 'n1',
    object: 'n2',
    predicate: 'treats',
    predicate_url: null,
    provenance: [{ infores: 'infores:x', records: [] }],
    publications: {},
    metadata: null,
    trials: [],
    drug_labels: [{ id: 'dailymed:a', infores: 'infores:x' }, { id: 'dailymed:a', infores: 'infores:y' }],
    source_time: null,
    tags: {},
  };

  it('accepts drug labels given as an ID and the source that reported it', () => {
    expect(isCanvasEdgeDetail(detail)).toBe(true);
  });

  it('accepts an edge saved before drug labels existed', () => {
    expect(isCanvasEdgeDetail({ ...detail, drug_labels: undefined })).toBe(true);
  });

  it('rejects drug labels given as bare IDs or without a source', () => {
    expect(isCanvasEdgeDetail({ ...detail, drug_labels: ['dailymed:a'] })).toBe(false);
    expect(isCanvasEdgeDetail({ ...detail, drug_labels: [{ id: 'dailymed:a' }] })).toBe(false);
  });
});
