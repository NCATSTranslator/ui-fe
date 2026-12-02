import { describe, expect, it } from 'vitest';
import { summaryHtmlToText } from '@/features/ResultItem/utils/resultSummaryFunctions';

describe('summaryHtmlToText', () => {
  it('turns summary HTML into plain text, keeping line breaks and dropping tags', () => {
    const html = '<strong>Overview.</strong><br />Treats it (<a href="https://pubmed.ncbi.nlm.nih.gov/1/">PMID:1</a>).<br /><strong>Mechanism.</strong>';
    expect(summaryHtmlToText(html)).toBe('Overview.\nTreats it (PMID:1).\nMechanism.');
  });
});
