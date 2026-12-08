import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { cleanBlock, pageTexts, matchRecords, stem } from '../scripts/build-govtext.mjs';
import { decodePostings, snippet, govDocs } from '../src/services/textsearch.js';

afterEach(() => vi.unstubAllGlobals());

/** A Reducto parse as UFOCR stores it, cut down to what the build reads. */
const parse = (blocks, pages) => ({ result: { result: { chunks: [{ blocks }] }, usage: { num_pages: pages } } });
const block = (page, type, content) => ({ bbox: { page }, type, content });

describe('building the government text index', () => {
  it('cleans table markup, placeholders and headings out of a block', () => {
    expect(cleanBlock('<table><tr><th>Date</th><td>12 May &amp; 13 May</td></tr></table>')).toBe('Date 12 May & 13 May');
    expect(cleanBlock('| Filter | Phase |\n|-|-|\n| 0.99 | 25.0 |')).toBe('Filter Phase 0.99 25.0');
    expect(cleanBlock('Phone No.<empty>\n<signature>\nCHARLES E. GROGAN')).toBe('Phone No. CHARLES E. GROGAN');
    expect(cleanBlock('## 3.2 Effects')).toBe('3.2 Effects');
  });

  it('gathers each page’s text and leaves out the parser’s descriptions of pictures', () => {
    const pages = pageTexts(
      parse(
        [
          block(1, 'Title', 'Flying Discs'),
          block(1, 'Figure', 'The image is a sketch of a saucer.'),
          block(3, 'Text', 'Green fireball over Albuquerque.'),
          block(1, 'Text', 'Memorandum for the record.'),
        ],
        4,
      ),
    );
    expect(pages).toEqual(['Flying Discs Memorandum for the record.', '', 'Green fireball over Albuquerque.', '']);
  });

  it('keeps an OCR file only when war.gov lists a PDF of that name, preferring the document to a video of the same name', () => {
    const records = [
      { id: 'DOW-UAP-PR019', type: 'video', source_url: 'https://www.war.gov/medialink/ufo/release_1/dow-uap-d10-mission-report.pdf' },
      { id: 'DOW-UAP-D010', type: 'document', source_url: 'https://www.war.gov/medialink/ufo/release_1/dow-uap-d10-mission-report.pdf' },
      { id: 'x', type: 'document', source_url: 'https://www.war.gov/medialink/ufo/release_1/18_100754_%20general.pdf' },
      { id: 'photo', type: 'photograph', source_url: 'https://www.war.gov/medialink/ufo/release_1/fbi-photo-a1.jpg' },
      { id: 'clip', type: 'video', source_url: null },
    ];
    const files = ['files/dept_of_war/dow-uap-d10-mission-report.json', 'files/dept_of_war/18_100754_ general.json', 'files/dept_of_war/fbi-photo-a1.json'];
    const { matched, skipped } = matchRecords(files, records);
    expect(matched.map((m) => m.record.id)).toEqual(['DOW-UAP-D010', 'x']);
    expect(skipped).toEqual(['files/dept_of_war/fbi-photo-a1.json']);
    expect(stem('a/B%20c.PDF')).toBe('b c');
  });
});

describe('searching the government files', () => {
  it('marks every search word in a short passage around the first one', () => {
    const text = 'Preamble words here. The object was seen over Kazakhstan by the crew of a 747; later Kazakhstan radar saw nothing. More text follows after that for a while.';
    const parts = snippet(text, ['kazakhstan'], 30);
    expect(parts.filter((p) => p.mark).map((p) => p.text)).toEqual(['Kazakhstan']);
    const joined = parts.map((p) => p.text).join('');
    expect(joined.startsWith('…')).toBe(true);
    expect(joined.endsWith('…')).toBe(true);
    expect(joined).toContain('over Kazakhstan by');
    // Whole words only, any case; nothing to show when the page has the word in another spelling.
    expect(snippet('Kazakhstani', ['kazakhstan'])).toBeNull();
    expect(snippet('O’Brien said', ['obrien'])).toBeNull();
    expect(snippet('ROSWELL and roswell', ['roswell']).filter((p) => p.mark)).toHaveLength(2);
    expect(snippet('', ['x'])).toBeNull();
    // A passage that has to start inside a word does not mark the tail of that word as a hit.
    const cut = snippet('xxufo-------ufo end', ['ufo'], 10);
    expect(cut.filter((p) => p.mark)).toHaveLength(1);
    expect(cut.map((p) => p.text).join('')).toBe('…ufo-------ufo end');
  });

  it('groups pages by document, the documents with most pages first', async () => {
    const files = {
      'meta.json': {
        shards: ['g'],
        archives: [{ key: 'gov', issuePages: [3, 2] }],
        pages: 5,
        minPages: 1,
        maxPages: 100,
        common: [],
        fields: ['id', 'title', 'agency', 'release', 'released', 'pages', 'pdf', 'archived'],
        docs: [
          ['', 'FBI file', 'FBI', 1, '2026-05-08', 3, 'https://www.war.gov/a.pdf', ''],
          ['DOW-UAP-D1', 'Mission report', 'Department of War', 1, '2026-05-08', 2, 'https://www.war.gov/b.pdf', ''],
        ],
      },
      'g.json': { green: '2,1,1', glow: '0' }, // pages 2, 3, 4
    };
    vi.stubGlobal('fetch', async (url) => ({ ok: true, status: 200, json: async () => files[String(url).split('/').pop()] }));
    const { searchGovFiles } = await import('../src/services/textsearch.js');
    const r = await searchGovFiles('/base/', 'green');
    expect(r.groups.map((g) => [g.doc.title, g.pages])).toEqual([
      ['Mission report', [0, 1]],
      ['FBI file', [2]],
    ]);
    expect((await searchGovFiles('/base/', 'green zebra')).missing).toEqual(['zebra']);
  });
});

const META = new URL('../public/data/govtext/meta.json', import.meta.url);
describe.runIf(existsSync(META))('government text index', () => {
  const meta = existsSync(META) ? JSON.parse(readFileSync(META, 'utf8')) : null;

  it('counts its pages, links every document to its war.gov PDF and credits both datasets', () => {
    const docs = govDocs(meta);
    expect(docs.length).toBeGreaterThan(50);
    expect(meta.pages).toBe(docs.reduce((n, d) => n + d.pages, 0));
    expect(meta.archives[0].issuePages).toEqual(docs.map((d) => d.pages));
    for (const d of docs) {
      expect(d.pdf, d.title).toMatch(/^https:\/\/www\.war\.gov\/medialink\/ufo\/.+\.pdf$/i);
      expect(d.title).toBeTruthy();
    }
    expect(meta.credit.text.dataset).toBe('https://huggingface.co/datasets/speakupforthetrees/ufocr');
    expect(meta.credit.list.dataset).toBe('https://huggingface.co/datasets/aliens-co-il/aliens-ufo-files');
    expect([meta.credit.text.license, meta.credit.list.license]).toEqual(['CC BY 4.0', 'CC BY 4.0']);
  });

  it('finds a word in the text where the index says it is', () => {
    const k = JSON.parse(readFileSync(new URL('../public/data/govtext/k.json', import.meta.url), 'utf8'));
    const [first] = decodePostings(k.kazakhstan);
    let doc = 0;
    let leaf = first;
    while (leaf >= meta.archives[0].issuePages[doc]) leaf -= meta.archives[0].issuePages[doc++];
    const pages = JSON.parse(readFileSync(new URL(`../public/data/govtext/p/${doc}.json`, import.meta.url), 'utf8'));
    expect(pages).toHaveLength(meta.docs[doc][5]);
    expect(snippet(pages[leaf], ['kazakhstan'])).not.toBeNull();
  });
});
