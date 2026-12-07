import { describe, expect, it } from 'vitest';
import { getClinicalTrialUrl, getPmcUrl, getPubmedUrl } from '@/features/Core/utils/sourceLinks';

describe('getPubmedUrl', () => {
  it.each(['1442369', 'PMID:1442369', 'pmid:1442369', 'PMID 1442369'])('links "%s" to its PubMed page', id => {
    expect(getPubmedUrl(id)).toBe('https://pubmed.ncbi.nlm.nih.gov/1442369/');
  });
});

describe('getPmcUrl', () => {
  it.each(['7654321', 'PMC7654321', 'PMC:7654321', 'PMC:PMC7654321', 'pmc7654321'])('links "%s" to its PMC page', id => {
    expect(getPmcUrl(id)).toBe('https://pmc.ncbi.nlm.nih.gov/articles/PMC7654321/');
  });
});

describe('getClinicalTrialUrl', () => {
  it.each(['NCT01234567', 'nct01234567', 'clinicaltrials:NCT01234567'])('links "%s" to its study page', id => {
    expect(getClinicalTrialUrl(id)).toBe('https://clinicaltrials.gov/study/NCT01234567');
  });

  it('keeps an id that holds no NCT number, without its prefix', () => {
    expect(getClinicalTrialUrl('clinicaltrials:ABC123')).toBe('https://clinicaltrials.gov/study/ABC123');
  });
});
