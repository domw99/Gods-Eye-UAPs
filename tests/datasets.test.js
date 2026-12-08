import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { GOV_FILES } from '../src/data/govFiles.js';
import { parseIdentifier } from '../scripts/build-bluebook.mjs';
import { keepUnseen, parseAssetRef, parseIdList, readKnownList, withKnown, parseTitle, takenDate, byDate } from '../scripts/sync-dvids.mjs';
import { officialToItem } from '../src/data/items.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../public/data/${p}`, import.meta.url), 'utf8'));

describe('official U.S. footage catalogue', () => {
  const data = json('official-uap-media.json');
  it('has items with DVIDS ids, pages and embeds', () => {
    expect(data.items.length).toBeGreaterThan(100);
    for (const o of data.items) {
      expect(o.dvidsId).toMatch(/^\d+$/);
      expect(o.page).toMatch(/^https:\/\/www\.dvidshub\.net\//);
      if (o.type === 'video') expect(o.embed).toBe(`https://www.dvidshub.net/video/embed/${o.dvidsId}`);
      if (o.location) {
        expect(Math.abs(o.location.lat)).toBeLessThanOrEqual(90);
        expect(o.location.radiusKm).toBeGreaterThan(0);
      }
    }
  });
  it('normalises to list items', () => {
    const item = officialToItem(data.items[0]);
    expect(item.key).toBe(`official:${data.items[0].dvidsId}`);
    expect(['unresolved', 'explained', 'unassessed']).toContain(item.status);
  });
  it('keeps earlier items a sync could not look at, and takes the new copy of the rest', () => {
    const old = [{ type: 'video', dvidsId: '1', title: 'old one' }, { type: 'video', dvidsId: '2', title: 'old two' }, { type: 'image', dvidsId: '1', title: 'old image' }];
    const now = [{ type: 'video', dvidsId: '2', title: 'new two' }];
    expect(keepUnseen(now, old).map((i) => i.title)).toEqual(['new two', 'old one', 'old image']);
    expect(keepUnseen([], old)).toEqual(old);
    expect(keepUnseen(now, [])).toEqual(now);
  });
  it('reads asset ids given on the command line, and stops on one it cannot read', () => {
    expect(parseIdList('video:1030270, image:7201780 https://www.dvidshub.net/video/1017801/fbi-uap-pr007-slow-moving-objects-2026')).toEqual([
      { type: 'video', id: '1030270', slug: null },
      { type: 'image', id: '7201780', slug: null },
      { type: 'video', id: '1017801', slug: 'fbi-uap-pr007-slow-moving-objects-2026' },
    ]);
    expect(parseAssetRef('VIDEO:1030270')).toEqual({ type: 'video', id: '1030270', slug: null });
    for (const bad of ['audio:1030270', 'video:12', 'video:1030270x', 'https://example.com/video/1030270', 'http://www.dvidshub.net/video/1030270', '']) expect(parseAssetRef(bad)).toBeNull();
    expect(() => parseIdList('video:1030270,vidoe:1030274')).toThrow(/vidoe:1030274/);
    expect(() => parseIdList(undefined)).toThrow(/--ids needs/);
  });
  it('lists only readable assets, once each, in the committed id list, and they are in the catalogue', () => {
    const file = JSON.parse(readFileSync(new URL('../scripts/dvids-extra-ids.json', import.meta.url), 'utf8'));
    const known = readKnownList(file);
    expect(known.length).toBeGreaterThan(0);
    expect(new Set(known.map((a) => `${a.type}:${a.id}`)).size).toBe(known.length);
    for (const e of file.assets) expect(e.note, e.asset).toMatch(/\S/); // where the id came from
    const inCatalogue = new Set(data.items.map((i) => `${i.type}:${i.dvidsId}`));
    for (const a of known) expect(inCatalogue.has(`${a.type}:${a.id}`), `${a.type}:${a.id}`).toBe(true);
    expect(() => readKnownList({ assets: [{ asset: 'video:1' }] })).toThrow(/entry 1/);
    expect(() => readKnownList({})).toThrow(/"assets"/);
  });
  it('adds the listed assets the search did not find, once', () => {
    const found = [{ type: 'video', id: '1', slug: 'uap-one' }];
    const known = [{ type: 'video', id: '1', slug: null }, { type: 'image', id: '1', slug: null }, { type: 'video', id: '2', slug: null }, { type: 'video', id: '2', slug: null }];
    expect(withKnown(found, known)).toEqual([found[0], known[1], known[2]]);
    expect(withKnown([], known.slice(2))).toEqual([known[2]]);
  });
  it('reads release ids that carry a letter or run into the title, and the agency from them', () => {
    expect(parseTitle('DOW-UAP-PR057a, "Spherical UAP in clouds"')).toMatchObject({ releaseId: 'DOW-UAP-PR057A', agency: 'Department of War' });
    expect(parseTitle('FBI-UAP-PR001_Triangle-Orbs_2021')).toMatchObject({ releaseId: 'FBI-UAP-PR001', agency: 'FBI', year: 2021 });
    expect(parseTitle('DOW-UAP-PR166, Unresolved UAP Report, Middle East, 2020')).toMatchObject({ releaseId: 'DOW-UAP-PR166', status: 'unresolved', region: 'Middle East', year: 2020 });
    expect(parseTitle('PR-017, Unresolved UAP Report, Europe 2024')).toMatchObject({ releaseId: 'PR-017', region: 'Europe', year: 2024 });
    expect(parseTitle('LLE-UAP-PR004, Unresolved UAP Report, Colorado, October 2023')).toMatchObject({ agency: 'Local law enforcement', region: 'Colorado', year: 2023 });
    expect(parseTitle('Unresolved UAP Report: Middle East 2024')).toMatchObject({ releaseId: null, region: 'Middle East', year: 2024 });
    expect(parseTitle('DOW-UAP-PR075, "09JUN2021 [Platform] observed UAP in the ECS"').year).toBe(2021);
    expect(parseTitle('GOFAST - UAP').releaseId).toBeNull();
  });
  it('orders the catalogue newest first and, on one date, by DVIDS id, whatever order the assets were read in', () => {
    const a = { type: 'video', dvidsId: '9', dateTaken: '2023-01-01' };
    const b = { type: 'video', dvidsId: '10', dateTaken: '2023-01-01' };
    const c = { type: 'video', dvidsId: '1', year: 2024 };
    expect([a, b, c].sort(byDate)).toEqual([c, b, a]);
    expect([b, c, a].sort(byDate)).toEqual([c, b, a]);
    expect([...data.items].sort(byDate)).toEqual(data.items);
  });
  it('drops a release\'s "Date Taken" that is really its upload date', () => {
    const pr169 = parseTitle('DOW-UAP-PR169, Unresolved UAP Report, Middle East, 2023');
    expect(takenDate(pr169, '2026-11-18')).toBeNull();
    expect(takenDate(pr169, '2023-01-01')).toBe('2023-01-01');
    expect(takenDate(parseTitle('2013 Puerto Rico Object Reconstruction'), '2025-03-20')).toBe('2025-03-20'); // not a numbered release
    for (const o of data.items) if (o.releaseId && o.year && o.dateTaken) expect(Number(o.dateTaken.slice(0, 4)), o.title).toBe(o.year);
  });
});

describe('Project Blue Book layer', () => {
  it('parses Blue Book identifiers', () => {
    expect(parseIdentifier('1966-04-7104469-Ravenna-Mantua-Ohio')).toMatchObject({ year: 1966, month: 4, naid: '7104469', tokens: ['Ravenna', 'Mantua', 'Ohio'] });
    expect(parseIdentifier('1948-Summer-9670446-Bedford-Va')).toMatchObject({ year: 1948, month: null, tokens: ['Bedford', 'Va'] });
    expect(parseIdentifier('1952-07-7273984-Tremonton-Utah-1377-').tokens).toEqual(['Tremonton', 'Utah']);
  });
  it('places most files', () => {
    const bb = json('bluebook.json');
    expect(bb.records.length).toBeGreaterThan(10000);
    const placed = bb.records.filter((r) => r[1] != null).length;
    expect(placed / bb.records.length).toBeGreaterThan(0.9);
    const tremonton = bb.records.find((r) => r[0].startsWith('1952-07-7273984'));
    expect(tremonton[4]).toMatch(/Tremonton/);
  });
});

describe('NUFORC layer', () => {
  it('is columnar and consistent', () => {
    if (!existsSync(new URL('../public/data/nuforc.json', import.meta.url))) return;
    const n = json('nuforc.json');
    for (const col of ['lat', 'lon', 'date', 'shape', 'dur', 'place']) expect(n[col].length).toBe(n.count);
    expect(n.comments).toBeUndefined(); // narratives are never shipped
  });
});

describe('government files library', () => {
  it('links only over https and has content', () => {
    for (const f of GOV_FILES) {
      expect(f.text.length).toBeGreaterThan(40);
      for (const l of f.links || []) expect(l.url).toMatch(/^https:\/\//);
      for (const d of f.commons || []) expect(d.file).toMatch(/^File:/);
    }
  });
});
