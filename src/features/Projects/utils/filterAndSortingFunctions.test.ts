import { describe, it, expect } from 'vitest';
import { sortQueries, filterAndSortQueries } from './filterAndSortingFunctions';
import { UserQueryObject } from '@/features/Projects/types/projects.d';

type QueryOverrides = Partial<Omit<UserQueryObject['data'], 'statistics'>> & {
  result_count?: number | null;
  status?: UserQueryObject['status'];
};

const buildQuery = (qid: string, overrides: QueryOverrides = {}): UserQueryObject => {
  const { result_count = 0, status = 'complete', ...data } = overrides;
  return {
    sid: 1,
    status,
    data: {
      aras: [],
      bookmark_ids: [],
      deleted: false,
      note_count: 0,
      qid,
      query: { type: 'drug' },
      statistics: { result_count, aux_graph_count: 0 },
      time_created: new Date('2026-01-01'),
      time_updated: new Date('2026-01-01'),
      time_viewed: null,
      title: qid,
      ...data,
    },
  };
};

const qids = (queries: UserQueryObject[]) => queries.map(q => q.data.qid);

describe('sortQueries', () => {
  it('does not mutate the input array', () => {
    const queries = [buildQuery('b'), buildQuery('a')];
    const sorted = sortQueries(queries, 'name', 'asc');
    expect(sorted).not.toBe(queries);
    expect(qids(queries)).toEqual(['b', 'a']);
  });

  it('sorts by name case-insensitively', () => {
    const queries = [
      buildQuery('1', { title: 'banana' }),
      buildQuery('2', { title: 'Apple' }),
      buildQuery('3', { title: 'cherry' }),
    ];
    expect(qids(sortQueries(queries, 'name', 'asc'))).toEqual(['2', '1', '3']);
    expect(qids(sortQueries(queries, 'name', 'desc'))).toEqual(['3', '1', '2']);
  });

  it('treats a null title as an empty string', () => {
    const queries = [buildQuery('1', { title: 'a' }), buildQuery('2', { title: null })];
    expect(qids(sortQueries(queries, 'name', 'asc'))).toEqual(['2', '1']);
  });

  it('sorts by created time', () => {
    const queries = [
      buildQuery('new', { time_created: new Date('2026-03-01') }),
      buildQuery('old', { time_created: new Date('2026-01-01') }),
      buildQuery('mid', { time_created: new Date('2026-02-01') }),
    ];
    expect(qids(sortQueries(queries, 'created', 'asc'))).toEqual(['old', 'mid', 'new']);
    expect(qids(sortQueries(queries, 'created', 'desc'))).toEqual(['new', 'mid', 'old']);
  });

  it('sorts by bookmark count and note count', () => {
    const queries = [
      buildQuery('1', { bookmark_ids: ['a', 'b'], note_count: 0 }),
      buildQuery('2', { bookmark_ids: [], note_count: 5 }),
      buildQuery('3', { bookmark_ids: ['a'], note_count: 2 }),
    ];
    expect(qids(sortQueries(queries, 'bookmarks', 'asc'))).toEqual(['2', '3', '1']);
    expect(qids(sortQueries(queries, 'notes', 'desc'))).toEqual(['2', '3', '1']);
  });

  it('sorts by query type', () => {
    const queries = [
      buildQuery('1', { query: { type: 'pathfinder' } }),
      buildQuery('2', { query: { type: 'drug' } }),
      buildQuery('3', { query: { type: 'gene' } }),
    ];
    expect(qids(sortQueries(queries, 'queryType', 'asc'))).toEqual(['2', '3', '1']);
  });

  describe('results', () => {
    const queries = [
      buildQuery('many', { result_count: 1200 }),
      buildQuery('pending', { result_count: null }),
      buildQuery('zero', { result_count: 0 }),
      buildQuery('few', { result_count: 7 }),
    ];

    it('sorts numerically rather than lexically', () => {
      expect(qids(sortQueries(queries, 'results', 'desc'))).toEqual(['many', 'few', 'zero', 'pending']);
    });

    it('sorts queries without a count below those with zero results', () => {
      expect(qids(sortQueries(queries, 'results', 'asc'))).toEqual(['pending', 'zero', 'few', 'many']);
    });
  });

  it('keeps the original order for equal values and unsupported fields', () => {
    const queries = [buildQuery('1'), buildQuery('2'), buildQuery('3')];
    expect(qids(sortQueries(queries, 'results', 'desc'))).toEqual(['1', '2', '3']);
    expect(qids(sortQueries(queries, 'objects', 'asc'))).toEqual(['1', '2', '3']);
  });
});

describe('filterAndSortQueries', () => {
  it('filters by title case-insensitively, then sorts', () => {
    const queries = [
      buildQuery('1', { title: 'Asthma drugs', result_count: 3 }),
      buildQuery('2', { title: 'Diabetes genes', result_count: 9 }),
      buildQuery('3', { title: 'ASTHMA genes', result_count: 40 }),
      buildQuery('4', { title: null, result_count: 99 }),
    ];
    expect(qids(filterAndSortQueries(queries, 'results', 'desc', 'asthma'))).toEqual(['3', '1']);
  });
});
