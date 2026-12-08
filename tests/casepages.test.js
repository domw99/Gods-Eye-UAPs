import { describe, it, expect } from 'vitest';
import { casePage, sitemap, caseDate, clip, esc } from '../scripts/lib/case-pages.mjs';
import { shareableUrl, decodeHashPart } from '../src/app/links.js';
import { CASES } from '../src/data/cases/index.js';

const SITE = 'https://example.github.io/app/';

describe('case pages', () => {
  it('writes the case date as recorded, without a time-zone shift', () => {
    expect(caseDate('1561-04-14T05:00:00+01:00')).toBe('14 April 1561');
    expect(caseDate('2004-11-14T14:00:00-08:00')).toBe('14 November 2004');
    expect(caseDate('')).toBe('');
  });

  it('clips at a word boundary', () => {
    expect(clip('one two three four', 100)).toBe('one two three four');
    const c = clip('alpha beta gamma delta epsilon', 16);
    expect(c.length).toBeLessThanOrEqual(16);
    expect(c).toBe('alpha beta…');
  });

  it('escapes HTML', () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });

  it('gives every case a page with its own preview and a way on to the globe', () => {
    for (const c of CASES) {
      const page = casePage(c, { site: SITE, card: true });
      expect(page).toContain(`<meta property="og:url" content="${SITE}case/${c.id}/">`);
      expect(page).toContain(`<meta property="og:image" content="${SITE}cards/${c.id}.jpg">`);
      // Only a link shared from the app (#globe) goes straight on to the globe; a search result stays on the page.
      expect(page).toContain(`if(location.hash==="#globe")location.replace("../../#/case/${c.id}")`);
      expect(page).not.toMatch(/<script>location\.replace/);
      expect(page).toContain('<a class="open" href="../../#/case/');
      expect(page).toContain('made by <a href="https://github.com/domw99">domw99</a>');
      expect(page).not.toMatch(/undefined|\[object Object\]/);
    }
  });

  it('names the year in the title once', () => {
    const titleOf = (c) => casePage(c, { site: SITE }).match(/<title>([^<]*)<\/title>/)[1];
    expect(titleOf({ ...CASES[0], title: 'Lights over Kansas', date: '1965-08-02T21:00:00-05:00' })).toBe("Lights over Kansas (1965) · God's Eye // UAP");
    expect(titleOf({ ...CASES[0], title: 'The 1909 airship scare', date: '1909-07-01T21:00:00+12:00' })).toBe("The 1909 airship scare · God's Eye // UAP");
    for (const c of CASES) expect(titleOf(c), c.id).not.toMatch(/\b(\d{4})\b.*\(\1\)/);
  });

  it('falls back to the site image when a case has no card yet', () => {
    const page = casePage(CASES[0], { site: SITE, card: false });
    expect(page).toContain(`content="${SITE}og.jpg"`);
    expect(page).not.toContain('<img');
  });

  it('lists the app, the case index, the browse index, the open data and every case in the sitemap', () => {
    const xml = sitemap(SITE, ['a', 'b'], { lastmod: { b: '2026-01-02' } });
    expect(xml.match(/<url>/g)).toHaveLength(6);
    expect(xml).toContain(`<loc>${SITE}browse/</loc>`);
    expect(xml).toContain(`<loc>${SITE}case/</loc>`);
    expect(xml).toContain(`<loc>${SITE}open-data/</loc>`);
    expect(xml).toContain(`<loc>${SITE}case/b/</loc><lastmod>2026-01-02</lastmod>`);
    // No date is better than a made-up one (the build date on every page).
    expect(xml).toContain(`<url><loc>${SITE}case/a/</loc></url>`);
    expect(xml).toContain(`<url><loc>${SITE}</loc></url>`);
  });

  it('states when a case was revised only when its file says so', async () => {
    const { caseUpdated } = await import('../scripts/lib/case-pages.mjs');
    const ld = (c) => JSON.parse(casePage(c, { site: SITE }).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
    expect(ld(CASES[0]).dateModified).toBeUndefined();
    expect(ld(CASES[0]).datePublished).toBeUndefined();
    expect(ld({ ...CASES[0], updated: '2026-03-04' }).dateModified).toBe('2026-03-04');
    expect(caseUpdated({ updated: 'soon' })).toBeNull();
    expect(caseUpdated({ updated: '2026-13-45' })).toBeNull();
  });
});

describe('share links', () => {
  it('shares a case through its page', () => {
    expect(shareableUrl('https://x.github.io/app/#/case/nimitz-2004', '/app/')).toBe('https://x.github.io/app/case/nimitz-2004/#globe');
  });
  it('leaves other views, camera views and the dev server alone', () => {
    for (const href of ['https://x.github.io/app/#/bluebook/123', 'https://x.github.io/app/#/case/nimitz-2004/cam/1,2', 'https://x.github.io/app/'])
      expect(shareableUrl(href, '/app/')).toBe(href);
    expect(shareableUrl('http://localhost:5173/#/case/a', null)).toBe('http://localhost:5173/#/case/a');
  });
});

describe('reading a #/… link', () => {
  it('decodes escaped characters', () => {
    expect(decodeHashPart('roswell-1947')).toBe('roswell-1947');
    expect(decodeHashPart('Ca%C3%B1ada%20test')).toBe('Cañada test');
  });

  it('keeps a part it cannot decode instead of throwing', () => {
    expect(decodeHashPart('%')).toBe('%');
    expect(decodeHashPart('%E0%A4%A')).toBe('%E0%A4%A');
    expect(decodeHashPart('100%')).toBe('100%');
  });
});
