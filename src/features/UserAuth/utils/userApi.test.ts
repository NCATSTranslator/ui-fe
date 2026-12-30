import { describe, it, expect } from 'vitest';
import { generateSafeResultSet } from '@/features/UserAuth/utils/userApi';
import { makeTestEdge, makeTestNode, makeTestPath, makeTestResult, makeTestResultSet } from '@/features/ResultList/utils/resultTestFixtures';

describe('generateSafeResultSet', () => {
  it("saves only the drug labels the bookmarked result's edges reference", () => {
    const resultSet = makeTestResultSet(
      {
        e1: makeTestEdge('e1', {
          drug_labels: [
            { id: 'dailymed:used', infores: 'infores:a' },
            { id: 'dailymed:used', infores: 'infores:b' },
            { id: 'dailymed:missing', infores: 'infores:a' },
          ],
        }),
        other: makeTestEdge('other', { drug_labels: [{ id: 'dailymed:unused', infores: 'infores:a' }] }),
      },
      { n1: makeTestNode('n1'), n2: makeTestNode('n2') },
    );
    resultSet.data.paths = { p1: makeTestPath() };
    resultSet.data.drug_labels = {
      'dailymed:used': { infores: ['infores:a', 'infores:b'], url: 'https://labels.example/used' },
      'dailymed:unused': { infores: ['infores:a'], url: 'https://labels.example/unused' },
    };

    const saved = generateSafeResultSet(resultSet, makeTestResult('r1', { paths: ['p1'] }));

    expect(saved.data.drug_labels).toEqual({
      'dailymed:used': { infores: ['infores:a', 'infores:b'], url: 'https://labels.example/used' },
    });
  });

  it('does not save the summarization errors list', () => {
    const resultSet = makeTestResultSet(
      { e1: makeTestEdge('e1') },
      { n1: makeTestNode('n1'), n2: makeTestNode('n2') },
    );
    resultSet.data.paths = { p1: makeTestPath() };
    resultSet.data.errors = [{
      dropped: 'edge',
      reason: 'edge_not_in_knowledge_graph',
      agent: 'infores:aragorn',
      count: 1,
      items: [{ edge: 'e9' }],
    }];

    const saved = generateSafeResultSet(resultSet, makeTestResult('r1', { paths: ['p1'] }));

    expect(saved.data.errors).toEqual([]);
  });
});
