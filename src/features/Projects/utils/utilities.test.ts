import { describe, it, expect } from 'vitest';
import { getQueryResultCountLabel } from './utilities';
import { QueryTypeString, UserQueryObject } from '@/features/Projects/types/projects.d';
import { buildUserQuery } from '@/test/buildUserQuery';

const buildQuery = (type: QueryTypeString, result_count: number | null): UserQueryObject =>
  buildUserQuery({ query: { type }, result_count });

describe('getQueryResultCountLabel', () => {
  it('pluralizes the label based on the count', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', 0))).toBe('0 Results');
    expect(getQueryResultCountLabel(buildQuery('gene', 1))).toBe('1 Result');
    expect(getQueryResultCountLabel(buildQuery('lookup', 473))).toBe('473 Results');
  });

  it('formats large counts with thousands separators', () => {
    expect(getQueryResultCountLabel(buildQuery('chemical', 1234))).toBe((1234).toLocaleString() + ' Results');
  });

  it('returns no label when the count is not available yet', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', null))).toBeUndefined();
  });

  it('returns no label for pathfinder queries', () => {
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 1))).toBeUndefined();
  });
});
