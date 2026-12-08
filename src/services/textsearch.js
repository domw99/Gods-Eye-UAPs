/**
 * Full-text search over every journal page (the MUFON UFO Journal and the
 * research archives) and over the government documents released on
 * war.gov/UFO. scripts/build-textindex.mjs and scripts/build-govtext.mjs write
 * word → pages indexes split by first letter under public/data/textindex/ and
 * public/data/govtext/; a search loads only the letters it needs. The
 * tokenizer here is shared with the builds.
 */
export const STOP = new Set(
  `about above after again against also although among another anyone anything around because been before being below between both came cannot could does doing down during each either else enough even ever every from further have having here hers herself himself however into itself just know known like made make many might more most much must myself near never only other others ours over same seen shall should since some such than that their theirs them themselves then there these they this those though through thus under until upon very were what when where whether which while whom whose will with within without would your yours yourself said says told page issue journal mufon ufos saucer saucers object objects sighting sightings reported report reports witness witnesses light lights time times year years night people`.split(/\s+/),
);

/** Index words: lower case, accents kept, 4–24 letters, at least one vowel, no runs of three of one letter. */
export function words(text) {
  const out = new Set();
  for (const m of String(text).toLowerCase().matchAll(/\p{L}[\p{L}'’]*\p{L}/gu)) {
    const w = m[0].replace(/['’]s$/, '').replace(/['’]/g, '');
    if (w.length < 4 || w.length > 24 || STOP.has(w)) continue;
    if (!/[aeiouyàâäéèêëîïôöùûü]/.test(w) || /(.)\1\1/.test(w)) continue;
    out.add(w);
  }
  return out;
}

/** The shard a word lives in: its first letter, accents removed, or "_". */
export const shardOf = (w) => {
  const c = w.normalize('NFD')[0];
  return /[a-z]/.test(c) ? c : '_';
};

/** Sorted page ids → base-36 deltas, e.g. [3, 10, 11] → "3,7,1". */
export const encodePostings = (ids) => ids.map((id, i) => (id - (i ? ids[i - 1] : 0)).toString(36)).join(',');
export function decodePostings(s) {
  let acc = 0;
  return s.split(',').map((d) => (acc += parseInt(d, 36)));
}

/** Pages on every list (lists sorted ascending). */
export function intersect(lists) {
  if (!lists.length) return [];
  const sorted = [...lists].sort((a, b) => a.length - b.length);
  let out = sorted[0];
  for (const list of sorted.slice(1)) {
    const set = new Set(list);
    out = out.filter((x) => set.has(x));
  }
  return out;
}

/** Page id → { archive, issue, leaf } from the page counts in meta. */
export function pageLocator(meta) {
  const starts = []; // [firstId, archive, issue]
  let id = 0;
  for (const a of meta.archives)
    a.issuePages.forEach((n, issue) => {
      starts.push([id, a.key, issue]);
      id += n;
    });
  return (pid) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid][0] <= pid) lo = mid;
      else hi = mid - 1;
    }
    const [first, archive, issue] = starts[lo];
    return { archive, issue, leaf: pid - first };
  };
}

const getJson = (url) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    return r.json();
  });

/** A word index under data/<dir>/ (meta.json plus one shard per first letter), each file fetched once on first use. */
function wordIndex(dir) {
  let metaPromise = null;
  const shards = new Map();
  const meta = (base) =>
    (metaPromise ||= getJson(`${base}data/${dir}/meta.json`).catch((e) => {
      metaPromise = null;
      throw e;
    }));
  /**
   * Pages that contain every searchable word of the query. Words on too many
   * pages to index come back in `common` and do not narrow the search; words
   * the index lacks (on fewer than `meta.minPages` pages) come back in `missing`.
   */
  async function search(base, query) {
    const m = await meta(base);
    const terms = [...words(query)];
    const found = [];
    const common = []; // on too many pages to index: they do not narrow the search
    const missing = []; // on too few pages, or nowhere
    for (const t of terms) {
      const k = shardOf(t);
      if (!m.shards.includes(k)) {
        missing.push(t);
        continue;
      }
      if (!shards.has(k)) {
        const p = getJson(`${base}data/${dir}/${k}.json`);
        p.catch(() => shards.delete(k));
        shards.set(k, p);
      }
      const shard = await shards.get(k);
      const postings = Object.hasOwn(shard, t) ? shard[t] : null; // "constructor" is a word, and shard.constructor is Object
      if (postings) found.push({ term: t, pages: decodePostings(postings) });
      else if (m.common?.includes(t)) common.push(t);
      else missing.push(t);
    }
    const locate = pageLocator(m);
    // A word the index has never seen means no page has them all.
    const hits = found.length && !missing.length ? intersect(found.map((f) => f.pages)).map(locate) : [];
    return { terms: found.map((f) => f.term), common, missing, hits, totalPages: m.pages, minPages: m.minPages ?? 3, maxPages: m.maxPages, meta: m };
  }
  return { meta, search };
}

const journalIndex = wordIndex('textindex');
const govIndex = wordIndex('govtext');

/** Search every journal page: hits are { archive, issue, leaf }. */
export const searchJournals = (base, query) => journalIndex.search(base, query);

/** The government index's meta.json: its documents, page count and credits. */
export const govMeta = (base) => govIndex.meta(base);

/** The documents of the government index: meta.docs rows as objects. */
export const govDocs = (meta) => meta.docs.map((row) => Object.fromEntries(meta.fields.map((f, i) => [f, row[i]])));

/**
 * Search the documents released on war.gov/UFO. Hits come grouped by document,
 * the documents with the most matching pages first: { doc, pages: [0-based page…] }.
 */
export async function searchGovFiles(base, query) {
  const r = await govIndex.search(base, query);
  const docs = govDocs(r.meta);
  const byDoc = new Map();
  for (const { issue, leaf } of r.hits) {
    if (!byDoc.has(issue)) byDoc.set(issue, { index: issue, doc: docs[issue], pages: [] });
    byDoc.get(issue).pages.push(leaf);
  }
  const groups = [...byDoc.values()].sort((a, b) => b.pages.length - a.pages.length || a.index - b.index);
  return { ...r, groups, credit: r.meta.credit, docCount: docs.length, listed: r.meta.listed };
}

const govText = new Map();
/** One document's text, page by page (fetched once, when one of its results is first shown). */
export function govPages(base, index) {
  if (!govText.has(index)) {
    const p = getJson(`${base}data/govtext/p/${index}.json`);
    p.catch(() => govText.delete(index));
    govText.set(index, p);
  }
  return govText.get(index);
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * A short passage of `text` around the first of `terms`, as [{ text, mark }]
 * pieces with every term marked, or null when none is found as a word (a page
 * can match through a spelling the tokenizer changed, such as O’Brien).
 */
export function snippet(text, terms, radius = 90) {
  if (!text || !terms.length) return null;
  const re = new RegExp(`(?<!\\p{L})(?:${terms.map(escapeRe).join('|')})(?!\\p{L})`, 'giu');
  const first = re.exec(text);
  if (!first) return null;
  let a = Math.max(0, first.index - radius);
  let b = Math.min(text.length, first.index + first[0].length + radius);
  // Start and end on a word boundary, not halfway through a word.
  const end = first.index + first[0].length;
  if (a > 0) {
    const sp = text.indexOf(' ', a);
    if (sp >= 0 && sp < first.index) a = sp + 1;
  }
  if (b < text.length) {
    const sp = text.lastIndexOf(' ', b);
    if (sp >= end) b = sp;
  }
  const part = text.slice(a, b);
  const out = [];
  let at = 0;
  re.lastIndex = 0;
  for (const m of part.matchAll(re)) {
    // The passage can start inside a word (no space to start on): the lookbehind cannot see the letter cut off before it.
    if (m.index === 0 && a > 0 && /\p{L}/u.test(text[a - 1])) continue;
    if (m.index > at) out.push({ text: part.slice(at, m.index), mark: false });
    out.push({ text: m[0], mark: true });
    at = m.index + m[0].length;
  }
  if (at < part.length) out.push({ text: part.slice(at), mark: false });
  if (a > 0) out[0] = { ...out[0], text: `…${out[0].text}` };
  if (b < text.length) out[out.length - 1] = { ...out[out.length - 1], text: `${out[out.length - 1].text}…` };
  return out;
}
