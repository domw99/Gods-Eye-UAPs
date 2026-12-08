#!/usr/bin/env node
/**
 * Build a word index over the text of the U.S. government UAP documents
 * released on war.gov/UFO (the 2026 PURSUE releases), so the journal search
 * can look inside them too.
 *
 * The text is UFOCR (speakupforthetrees/ufocr on Hugging Face, CC BY 4.0):
 * the Department of War archive's PDFs parsed page by page with Reducto. The
 * titles, agencies, release dates and PDF links are war.gov's, as listed in
 * "The US Government UFO Files (war.gov/ufo), analyzed" (aliens-co-il/
 * aliens-ufo-files, ALIENS magazine, CC BY 4.0). A UFOCR file is kept only
 * when war.gov lists a PDF of the same name, so every result links to its
 * original. UFOCR's FBI Vault folder is left out: it is not part of PURSUE.
 *
 * Writes public/data/govtext/:
 *   meta.json   the documents, page counts, shards and credits
 *   <a-z_>.json word → pages, one file per first letter (as textindex/)
 *   p/<n>.json  document n's text, one string per page, for the snippets
 *               under each result; loaded only for the results on screen
 *
 *   node scripts/build-govtext.mjs
 */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, cached } from './lib/geonames.mjs';
import { words, shardOf, encodePostings } from '../src/services/textsearch.js';
import { isMain } from './lib/is-main.mjs';

const OUT = path.join(ROOT, 'public/data/govtext');
const HF = 'https://huggingface.co';
export const OCR_DATASET = 'speakupforthetrees/ufocr';
export const LIST_DATASET = 'aliens-co-il/aliens-ufo-files';
const OCR_DIR = 'files/dept_of_war';
const MAX_PAGES = 1500; // words on more pages than this are too common to help

const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

/** A file name without folder or extension, as UFOCR and war.gov both spell it, for matching. */
export const stem = (name) => decodeURIComponent(String(name).split('/').pop()).replace(/\.[a-z0-9]+$/i, '').toLowerCase();

/** One parsed block's text: table markup, placeholders and markdown marks removed, spaces collapsed. */
export function cleanBlock(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, ' ') // HTML tables, <empty>, <signature>
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' })[e])
    .replace(/^\s*#+\s+/gm, '')
    .replace(/\|[\s|:-]*/g, ' ') // markdown table rules and cell bars
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A Reducto parse as one string per page. "Figure" blocks are left out: their
 * text is the parser's description of a picture, not words on the page.
 */
export function pageTexts(parse) {
  const pages = [];
  const r = parse?.result;
  for (const chunk of r?.result?.chunks || [])
    for (const b of chunk.blocks || []) {
      const n = b.bbox?.page;
      if (!(n >= 1) || b.type === 'Figure') continue;
      const text = cleanBlock(b.content);
      if (text) pages[n - 1] = pages[n - 1] ? `${pages[n - 1]} ${text}` : text;
    }
  const count = Math.max(pages.length, r?.usage?.num_pages || 0);
  return Array.from({ length: count }, (_, i) => pages[i] || '');
}

/** The war.gov record (a document, not a video sharing its name) for each OCR file; files war.gov does not list are skipped. */
export function matchRecords(ocrFiles, records) {
  const byStem = new Map();
  for (const r of records) {
    if (!r.source_url || !/\.pdf$/i.test(r.source_url)) continue;
    const k = stem(r.source_url);
    if (!byStem.has(k) || r.type === 'document') byStem.set(k, r);
  }
  const matched = [];
  const skipped = [];
  for (const f of ocrFiles) {
    const r = byStem.get(stem(f));
    if (r) matched.push({ file: f, record: r });
    else skipped.push(f);
  }
  return { matched, skipped };
}

const releaseOf = (url) => Number(/\/release_(\d+)\//.exec(url)?.[1]) || 0;
/** War.gov's record number (DOW-UAP-D010…), or '' for records it lists without one. */
const officialId = (id) => (/^[A-Z]+-UAP-[A-Z]*\d+/.test(id || '') ? id : '');
/** Release, then war.gov's own order of numbers (D9 before D10), then title. */
const byRelease = (a, b) =>
  releaseOf(a.record.source_url) - releaseOf(b.record.source_url) ||
  a.record.title.localeCompare(b.record.title, 'en', { numeric: true });

async function main() {
  const info = await getJson(`${HF}/api/datasets/${OCR_DATASET}`);
  const listInfo = await getJson(`${HF}/api/datasets/${LIST_DATASET}`);
  for (const d of [info, listInfo]) if (d.cardData?.license !== 'cc-by-4.0') throw new Error(`${d.id} is no longer CC BY 4.0 (${d.cardData?.license}); check its terms first`);
  const list = JSON.parse(await cached(`govtext/${listInfo.sha}/ufo-files.json`, `${HF}/datasets/${LIST_DATASET}/resolve/${listInfo.sha}/ufo-files.json`));
  const files = info.siblings.map((s) => s.rfilename).filter((f) => f.startsWith(`${OCR_DIR}/`) && f.endsWith('.json'));
  const { matched, skipped } = matchRecords(files, list.records);
  matched.sort(byRelease);

  const postings = new Map();
  const docs = [];
  const texts = [];
  let pageId = 0;
  for (const { file, record } of matched) {
    const url = `${HF}/datasets/${OCR_DATASET}/resolve/${info.sha}/${file.split('/').map(encodeURIComponent).join('/')}`;
    const pages = pageTexts(JSON.parse(await cached(`govtext/${info.sha}/${path.basename(file)}`, url)));
    docs.push([officialId(record.id), record.title, record.agency || '', releaseOf(record.source_url), record.release_date || '', pages.length, record.source_url, record.archived_url || '']);
    texts.push(pages);
    for (const page of pages) {
      for (const w of words(page)) {
        let l = postings.get(w);
        if (!l) postings.set(w, (l = []));
        l.push(pageId);
      }
      pageId++;
    }
  }

  const shards = {};
  const common = [];
  for (const [w, l] of [...postings].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (l.length > MAX_PAGES) common.push(w);
    else (shards[shardOf(w)] ||= {})[w] = encodePostings(l);
  }
  await rm(OUT, { recursive: true, force: true });
  await mkdir(path.join(OUT, 'p'), { recursive: true });
  let indexBytes = 0;
  let textBytes = 0;
  for (const [k, ws] of Object.entries(shards)) {
    const json = JSON.stringify(ws) + '\n';
    indexBytes += json.length;
    await writeFile(path.join(OUT, `${k}.json`), json);
  }
  for (const [i, pages] of texts.entries()) {
    const json = JSON.stringify(pages) + '\n';
    textBytes += Buffer.byteLength(json);
    await writeFile(path.join(OUT, 'p', `${i}.json`), json);
  }
  const meta = {
    generated: new Date().toISOString(),
    note: 'Word → pages index over the text of the documents released on war.gov/UFO, one file per first letter; p/<n>.json holds document n’s pages. Page ids count pages through the documents in order.',
    credit: {
      text: { name: 'UFOCR', dataset: `${HF}/datasets/${OCR_DATASET}`, revision: info.sha, license: 'CC BY 4.0' },
      list: { name: list.name, dataset: `${HF}/datasets/${LIST_DATASET}`, version: list.version, license: 'CC BY 4.0', attribution: list.attribution },
    },
    fields: ['id', 'title', 'agency', 'release', 'released', 'pages', 'pdf', 'archived'],
    docs,
    pages: pageId,
    archives: [{ key: 'gov', issuePages: docs.map((d) => d[5]) }],
    releases: [...new Set(docs.map((d) => d[3]))],
    listed: list.records.filter((r) => r.type === 'document').length,
    minPages: 1,
    maxPages: MAX_PAGES,
    shards: Object.keys(shards).sort(),
    common,
  };
  await writeFile(path.join(OUT, 'meta.json'), JSON.stringify(meta) + '\n');
  if (skipped.length) console.log(`Not listed on war.gov as a PDF of that name, skipped: ${skipped.map((f) => path.basename(f)).join(', ')}`);
  console.log(`${docs.length} documents, ${pageId} pages, ${postings.size} words; index ${(indexBytes / 1e6).toFixed(2)} MB in ${meta.shards.length} shards, text ${(textBytes / 1e6).toFixed(2)} MB`);
}

if (isMain(import.meta.url))
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
