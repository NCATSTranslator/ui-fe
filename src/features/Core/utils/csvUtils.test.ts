import { describe, it, expect } from 'vitest';
import { escapeCSVValue, generateDenormalizedRows, rowsToCSV } from '@/features/Core/utils/csvUtils';
import type { ExportedResultSet } from '@/features/ResultDownload/types/download.d';

describe('escapeCSVValue', () => {
  it('leaves plain values alone and blanks null/undefined', () => {
    expect(escapeCSVValue('plain text')).toBe('plain text');
    expect(escapeCSVValue(42)).toBe('42');
    expect(escapeCSVValue(null)).toBe('');
    expect(escapeCSVValue(undefined)).toBe('');
  });

  it('quotes values containing delimiters, quotes, or line breaks', () => {
    expect(escapeCSVValue('a,b')).toBe('"a,b"');
    expect(escapeCSVValue('a;b')).toBe('"a;b"');
    expect(escapeCSVValue('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCSVValue('line one\nline two')).toBe('"line one\nline two"');
    expect(escapeCSVValue('line one\rline two')).toBe('"line one\rline two"');
  });

  it('neutralizes text that a spreadsheet would run as a formula', () => {
    expect(escapeCSVValue('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCSVValue('+1')).toBe("'+1");
    expect(escapeCSVValue('-cmd')).toBe("'-cmd");
    expect(escapeCSVValue('@import')).toBe("'@import");
    expect(escapeCSVValue('=HYPERLINK("x","y")')).toBe('"\'=HYPERLINK(""x"",""y"")"');
  });

  it('keeps negative numbers numeric', () => {
    expect(escapeCSVValue(-5)).toBe('-5');
  });
});

describe('rowsToCSV', () => {
  it('writes the header line then one escaped line per row, in header order', () => {
    const csv = rowsToCSV(['b', 'a'], [{ a: 'x,y', b: 1 }, { a: '', b: 2 }]);
    expect(csv).toBe('b,a\n1,"x,y"\n2,');
  });

  it('writes only the header line when there are no rows', () => {
    expect(rowsToCSV<{ a: string }>(['a'], [])).toBe('a');
  });
});

describe('generateDenormalizedRows', () => {
  it("lists each edge's drug labels and their links, leaving out labels the export has no entry for", () => {
    const edge = { predicate: 'treats', knowledge_level: 'trusted', provenance: [], aras: [], publications: {}, trials: [] };
    const exported = {
      results: [{ id: 'r1', drug_name: 'Drug', subject: 'n1', object: 'n3', paths: ['p1'] }],
      nodes: {},
      edges: {
        e1: { ...edge, id: 'e1', drug_labels: ['dailymed:label1', 'dailymed:missing', 'dailymed:label2'] },
        e2: { ...edge, id: 'e2', drug_labels: [] },
      },
      paths: { p1: { id: 'p1', subgraph: ['n1', 'e1', 'n2', 'e2', 'n3'], aras: [] } },
      publications: {},
      trials: {},
      drug_labels: {
        'dailymed:label1': { infores: ['infores:test'], url: 'https://labels.example/1' },
        'dailymed:label2': { infores: ['infores:test'], url: 'https://labels.example/2' },
      },
    } as unknown as ExportedResultSet;

    const rows = generateDenormalizedRows('r1', exported);

    expect(rows.map(row => [row.edge_id, row.drug_label_ids, row.drug_label_urls])).toEqual([
      ['e1', 'dailymed:label1;dailymed:label2', 'https://labels.example/1;https://labels.example/2'],
      ['e2', '', ''],
    ]);
  });
});
