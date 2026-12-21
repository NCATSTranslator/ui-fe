import { describe, it, expect } from 'vitest';
import {
  generateQueryTitle,
  generateQueryTitleFromQueryObject,
  getQueryTitleFromDecodedParams,
  getQueryTitleSegments,
  getHighlightedTitlePieces,
} from './queryTitleUtils';
import { UserQueryObject } from '@/features/Projects/types/projects.d';
import { buildUserQuery } from '@/test/buildUserQuery';

const buildQuery = (
  type: UserQueryObject['data']['query']['type'],
  direction: string | null,
  overrides: Partial<UserQueryObject['data']['query']> = {},
): UserQueryObject => buildUserQuery({
  query: { type, direction, node_one_label: 'TP53 (Human)', ...overrides },
});

describe('getQueryTitleFromDecodedParams', () => {
  it('uses query type ID from URL for chemical downregulators', () => {
    expect(getQueryTitleFromDecodedParams('l=TP53 (Human)&i=NCBIGene:7157&t=2'))
      .toBe('TP53 (Human) — Chemical Downregulators');
  });

  it('uses query type ID from URL for chemical upregulators', () => {
    expect(getQueryTitleFromDecodedParams('l=TP53 (Human)&i=NCBIGene:7157&t=1'))
      .toBe('TP53 (Human) — Chemical Upregulators');
  });
});

describe('generateQueryTitle', () => {
  it('distinguishes chemical up vs down by numeric type ID', () => {
    expect(generateQueryTitle('1', 'TP53 (Human)', '', null))
      .toBe('TP53 (Human) — Chemical Upregulators');
    expect(generateQueryTitle('2', 'TP53 (Human)', '', null))
      .toBe('TP53 (Human) — Chemical Downregulators');
  });
});

describe('generateQueryTitleFromQueryObject', () => {
  it('uses direction when resolving chemical query titles', () => {
    expect(generateQueryTitleFromQueryObject(buildQuery('chemical', 'increased')))
      .toBe('TP53 (Human) — Chemical Upregulators');
    expect(generateQueryTitleFromQueryObject(buildQuery('chemical', 'decreased')))
      .toBe('TP53 (Human) — Chemical Downregulators');
  });

  it('uses direction when resolving gene query titles', () => {
    expect(generateQueryTitleFromQueryObject(buildQuery('gene', 'increased')))
      .toBe('TP53 (Human) — Gene Upregulation');
    expect(generateQueryTitleFromQueryObject(buildQuery('gene', 'decreased')))
      .toBe('TP53 (Human) — Gene Downregulation');
  });
});

describe('getQueryTitleSegments', () => {
  it('marks only the term of a smart query title', () => {
    expect(getQueryTitleSegments('TP53 (Human) — Chemical Upregulators', { type: 'chemical' })).toEqual([
      { text: 'TP53 (Human)', isTerm: true },
      { text: ' — Chemical Upregulators', isTerm: false },
    ]);
  });

  it('marks only the term of a lookup title', () => {
    expect(getQueryTitleSegments('Asthma — Gene Lookup', { type: 'lookup' })).toEqual([
      { text: 'Asthma', isTerm: true },
      { text: ' — Gene Lookup', isTerm: false },
    ]);
  });

  it('marks both terms of a pathfinder title, but not the "and" or the suffix', () => {
    expect(getQueryTitleSegments('Asthma and Albuterol — Gene Connections', { type: 'pathfinder' })).toEqual([
      { text: 'Asthma', isTerm: true },
      { text: ' and ', isTerm: false },
      { text: 'Albuterol', isTerm: true },
      { text: ' — Gene Connections', isTerm: false },
    ]);
  });

  it('handles a pathfinder title without a constraint', () => {
    expect(getQueryTitleSegments('Asthma and Albuterol', { type: 'pathfinder' })).toEqual([
      { text: 'Asthma', isTerm: true },
      { text: ' and ', isTerm: false },
      { text: 'Albuterol', isTerm: true },
    ]);
  });

  it('uses the first node label to split pathfinder terms that contain "and"', () => {
    const query = { type: 'pathfinder' as const, node_one_label: 'hand, foot and mouth disease' };
    expect(getQueryTitleSegments('Hand, Foot and Mouth Disease and Fever — Gene Connections', query)).toEqual([
      { text: 'Hand, Foot and Mouth Disease', isTerm: true },
      { text: ' and ', isTerm: false },
      { text: 'Fever', isTerm: true },
      { text: ' — Gene Connections', isTerm: false },
    ]);
  });

  it('keeps ambiguous pathfinder terms together when the labels are unknown', () => {
    expect(getQueryTitleSegments('Hand, Foot and Mouth Disease and Fever', { type: 'pathfinder' })).toEqual([
      { text: 'Hand, Foot and Mouth Disease and Fever', isTerm: true },
    ]);
  });

  it('does not split "and" in non-pathfinder titles', () => {
    expect(getQueryTitleSegments('Salt and Pepper — Drugs', { type: 'drug' })).toEqual([
      { text: 'Salt and Pepper', isTerm: true },
      { text: ' — Drugs', isTerm: false },
    ]);
  });

  it('treats a title without a suffix as a single term', () => {
    expect(getQueryTitleSegments('No title available', { type: 'drug' })).toEqual([
      { text: 'No title available', isTerm: true },
    ]);
  });
});

describe('getHighlightedTitlePieces', () => {
  const segments = [
    { text: 'Asthma', isTerm: true },
    { text: ' — Drugs', isTerm: false },
  ];

  it('returns the segments unchanged without a search term', () => {
    expect(getHighlightedTitlePieces(segments)).toEqual([
      { text: 'Asthma', isTerm: true, isMatch: false },
      { text: ' — Drugs', isTerm: false, isMatch: false },
    ]);
  });

  it('marks case-insensitive matches within a segment', () => {
    expect(getHighlightedTitlePieces(segments, 'STH')).toEqual([
      { text: 'A', isTerm: true, isMatch: false },
      { text: 'sth', isTerm: true, isMatch: true },
      { text: 'ma', isTerm: true, isMatch: false },
      { text: ' — Drugs', isTerm: false, isMatch: false },
    ]);
  });

  it('marks a match that spans segments while keeping each piece\'s emphasis', () => {
    expect(getHighlightedTitlePieces(segments, 'ma — dr')).toEqual([
      { text: 'Asth', isTerm: true, isMatch: false },
      { text: 'ma', isTerm: true, isMatch: true },
      { text: ' — Dr', isTerm: false, isMatch: true },
      { text: 'ugs', isTerm: false, isMatch: false },
    ]);
  });

  it('marks every occurrence, including adjacent ones', () => {
    expect(getHighlightedTitlePieces([{ text: 'aaab', isTerm: true }], 'a')).toEqual([
      { text: 'a', isTerm: true, isMatch: true },
      { text: 'a', isTerm: true, isMatch: true },
      { text: 'a', isTerm: true, isMatch: true },
      { text: 'b', isTerm: true, isMatch: false },
    ]);
  });
});
