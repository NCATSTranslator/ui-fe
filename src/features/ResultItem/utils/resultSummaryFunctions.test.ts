import { describe, expect, it } from 'vitest';
import { formatSummaryText, isResultSummaryEnabled, isSummaryEndpointMissing, summaryHtmlToText } from '@/features/ResultItem/utils/resultSummaryFunctions';
import type { QueryType } from '@/features/Query/types/querySubmission';
import type { Config } from '@/features/UserAuth/types/user';

const pmid = (id: string) => `<a href="https://pubmed.ncbi.nlm.nih.gov/${id}/" target="_blank" rel="noopener noreferrer">PMID:${id}</a>`;

describe('formatSummaryText', () => {
  it.each([
    'PMID:1442369',
    'PMID 1442369',
    'PMID: 1442369',
    'PMID1442369',
    'PMID#1442369',
    'pmid:1442369',
    'PubMed ID 1442369',
    'PubMed ID: 1442369',
  ])('links the PubMed citation "%s"', mention => {
    expect(formatSummaryText(`Shown in trials (${mention}).`)).toBe(`Shown in trials (${pmid('1442369')}).`);
  });

  it('links each article of a list cited under one prefix', () => {
    expect(formatSummaryText('See PMIDs 1442369, 20301421 and 31234567.'))
      .toBe(`See ${pmid('1442369')}, ${pmid('20301421')} and ${pmid('31234567')}.`);
    expect(formatSummaryText('See PMID: 1442369; PMID: 20301421.'))
      .toBe(`See ${pmid('1442369')}; ${pmid('20301421')}.`);
  });

  it('leaves a year or a count after a citation alone', () => {
    expect(formatSummaryText('Reported in PMID 1442369, 2020, in 350 patients.'))
      .toBe(`Reported in ${pmid('1442369')}, 2020, in 350 patients.`);
    expect(formatSummaryText('PMID 1442369 and 12000 patients were enrolled.'))
      .toBe(`${pmid('1442369')} and 12000 patients were enrolled.`);
    expect(formatSummaryText('PMID 1442369, 350000 participants.'))
      .toBe(`${pmid('1442369')}, 350000 participants.`);
  });

  it('does not link a number too long to be a PubMed id, or one run into a word', () => {
    expect(formatSummaryText('PMID:123456789')).toBe('PMID:123456789');
    expect(formatSummaryText('PMID:1442369abc')).toBe('PMID:1442369abc');
  });

  it('still links PMC articles and clinical trials, each to its own source', () => {
    const formatted = formatSummaryText('PMC7654321, PMID:1442369 and NCT01234567.');
    expect(formatted).toContain('<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7654321/" target="_blank" rel="noopener noreferrer">PMC7654321</a>');
    expect(formatted).toContain(pmid('1442369'));
    expect(formatted).toContain('<a href="https://clinicaltrials.gov/study/NCT01234567" target="_blank" rel="noopener noreferrer">NCT01234567</a>');
  });

  it('turns bold runs into strong text, starting a new line after a sentence', () => {
    expect(formatSummaryText('**Overview** Text.**Mechanism**'))
      .toBe('<strong>Overview</strong> Text.<br /><strong>Mechanism</strong>');
  });
});

describe('summaryHtmlToText', () => {
  it('turns summary HTML into plain text, keeping line breaks and dropping tags', () => {
    const html = '<strong>Overview.</strong><br />Treats it (<a href="https://pubmed.ncbi.nlm.nih.gov/1/">PMID:1</a>).<br /><strong>Mechanism.</strong>';
    expect(summaryHtmlToText(html)).toBe('Overview.\nTreats it (PMID:1).\nMechanism.');
  });
});

const makeConfig = (overrides: Partial<Config> = {}): Config => ({
  cached_queries: [],
  gaID: '',
  include_hashed_parameters: false,
  include_lookup: false,
  include_pathfinder: false,
  include_projects: false,
  include_query_status_polling: false,
  include_summarization: true,
  name_resolver: { endpoint: '' },
  social_providers: {},
  show_novelty_boost: false,
  summarizer: { endpoint: '/api/v1/summarizer/result' },
  ...overrides,
});

const queryType = (id: number) => ({ id }) as QueryType;

describe('isResultSummaryEnabled', () => {
  it('offers summaries for a drug-for-disease query with the flag on and an endpoint', () => {
    expect(isResultSummaryEnabled(queryType(0), makeConfig())).toBe(true);
  });

  it.each([
    ['the config has not loaded', queryType(0), null],
    ['the flag is off', queryType(0), makeConfig({ include_summarization: false })],
    ['the config has no summarizer entry', queryType(0), makeConfig({ summarizer: undefined })],
    ['the endpoint is empty', queryType(0), makeConfig({ summarizer: { endpoint: '' } })],
    ['the query is another type', queryType(1), makeConfig()],
    ['there is no query type', null, makeConfig()],
  ])('withholds summaries when %s', (_label, type, config) => {
    expect(isResultSummaryEnabled(type, config)).toBe(false);
  });
});

describe('isSummaryEndpointMissing', () => {
  it.each([
    ['the config has no summarizer entry', makeConfig({ summarizer: undefined })],
    ['the endpoint is empty', makeConfig({ summarizer: { endpoint: '' } })],
  ])('flags a config with the flag on when %s', (_label, config) => {
    expect(isSummaryEndpointMissing(config)).toBe(true);
  });

  it.each([
    ['the config has not loaded', null],
    ['the flag is off', makeConfig({ include_summarization: false, summarizer: undefined })],
    ['the endpoint is present', makeConfig()],
  ])('does not flag a config when %s', (_label, config) => {
    expect(isSummaryEndpointMissing(config)).toBe(false);
  });
});
