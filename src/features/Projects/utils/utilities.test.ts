import { describe, it, expect } from 'vitest';
import { getQueryResultCountLabel } from './utilities';
import { QueryTypeString, UserQueryObject } from '@/features/Projects/types/projects.d';
import { buildUserQuery } from '@/test/buildUserQuery';

const buildQuery = (
  type: QueryTypeString,
  result_count: number | null,
  aux_graph_count: number | null = 0,
): UserQueryObject => buildUserQuery({ query: { type }, result_count, aux_graph_count });

describe('getQueryResultCountLabel', () => {
  it('pluralizes the label based on the count', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', 0))).toBe('0 Results');
    expect(getQueryResultCountLabel(buildQuery('gene', 1))).toBe('1 Result');
    expect(getQueryResultCountLabel(buildQuery('lookup', 473))).toBe('473 Results');
  });

  it('formats large counts with thousands separators', () => {
    expect(getQueryResultCountLabel(buildQuery('chemical', 1234))).toBe((1234).toLocaleString() + ' Results');
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 1, 1234))).toBe((1234).toLocaleString() + ' Paths');
  });

  it('returns no label when the count is not available yet', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', null))).toBeUndefined();
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 1, null))).toBeUndefined();
  });

  it('ignores the aux graph count for non-pathfinder queries', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', 5, 99))).toBe('5 Results');
  });

  it('labels pathfinder queries with their aux graph count as paths', () => {
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 1, 0))).toBe('0 Paths');
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 1, 1))).toBe('1 Path');
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 1, 12))).toBe('12 Paths');
  });
});
