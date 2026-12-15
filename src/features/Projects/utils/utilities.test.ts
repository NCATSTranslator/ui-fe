import { describe, it, expect } from 'vitest';
import { getQueryResultCountLabel } from './utilities';
import { QueryTypeString, UserQueryObject } from '@/features/Projects/types/projects.d';
import { buildUserQuery } from '@/test/buildUserQuery';

const buildQuery = (
  type: QueryTypeString,
  result_count: string | null,
  aux_graph_count: string | null = 'No Results',
): UserQueryObject => buildUserQuery({ query: { type }, result_count, aux_graph_count });

describe('getQueryResultCountLabel', () => {
  it('shows the result count as the server sent it', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', 'No Results'))).toBe('No Results');
    expect(getQueryResultCountLabel(buildQuery('gene', '1+'))).toBe('1+');
    expect(getQueryResultCountLabel(buildQuery('lookup', '450+'))).toBe('450+');
    expect(getQueryResultCountLabel(buildQuery('chemical', '1200+'))).toBe('1200+');
  });

  it('returns no label when the count is not available yet', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', null))).toBeUndefined();
    expect(getQueryResultCountLabel(buildQuery('pathfinder', '1+', null))).toBeUndefined();
  });

  it('ignores the aux graph count for non-pathfinder queries', () => {
    expect(getQueryResultCountLabel(buildQuery('drug', '1+', '50+'))).toBe('1+');
    expect(getQueryResultCountLabel(buildQuery('drug', null, '50+'))).toBeUndefined();
  });

  it('shows the aux graph count as the server sent it for pathfinder queries', () => {
    expect(getQueryResultCountLabel(buildQuery('pathfinder', '1+', 'No Results'))).toBe('No Results');
    expect(getQueryResultCountLabel(buildQuery('pathfinder', '1+', '10+'))).toBe('10+');
    expect(getQueryResultCountLabel(buildQuery('pathfinder', 'No Results', '150+'))).toBe('150+');
  });
});
