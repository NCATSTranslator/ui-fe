import { UserQueryObject } from '@/features/Projects/types/projects.d';

type UserQueryData = UserQueryObject['data'];

export type UserQueryOverrides = Partial<Omit<UserQueryData, 'statistics' | 'query'>> & {
  /** Merged over the default query ({ type: 'drug' }) */
  query?: Partial<UserQueryData['query']>;
  result_count?: string | null;
  aux_graph_count?: string | null;
  status?: UserQueryObject['status'];
};

/**
 * Builds a complete UserQueryObject for tests, so each test only states the fields it cares about
 * @param {UserQueryOverrides} overrides - Fields to override on the default query
 * @returns {UserQueryObject} The query object
 */
export const buildUserQuery = (overrides: UserQueryOverrides = {}): UserQueryObject => {
  const { result_count = 'No Results', aux_graph_count = 'No Results', status = 'complete', query, ...data } = overrides;
  return {
    sid: 1,
    status,
    data: {
      aras: [],
      bookmark_ids: [],
      deleted: false,
      note_count: 0,
      qid: 'test-qid',
      query: { type: 'drug', ...query },
      statistics: { result_count, aux_graph_count },
      time_created: new Date('2026-01-01'),
      time_updated: new Date('2026-01-01'),
      time_viewed: null,
      title: null,
      ...data,
    },
  };
};
