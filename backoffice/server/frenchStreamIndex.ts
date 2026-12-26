/**
 * French-Stream — Index de recherche local basé sur les sitemaps officiels.
 *
 * POURQUOI :
 *   Depuis décembre 2026, french-stream.net bloque (403 / redirection) tout accès
 *   automatisé à /engine/ajax/search.php et à index.php?do=search. Son robots.txt
 *   interdit explicitement ces chemins aux robots. Toutes nos anciennes recherches
 *   renvoyaient donc 0 résultat.
 *
 * SOLUTION (robuste, conforme) :
 *   Le site publie des sitemaps XML officiels destinés aux robots
 *   (/sitemap.xml -> sitemap-1.xml, sitemap-2.xml, ...) qui listent ~51 000 fiches
 *   (films + séries) avec leur ID et leur slug. On les télécharge périodiquement,
 *   on construit un index local tolérant (accents, apostrophes, fautes de slug),
 *   et la recherche se fait instantanément en mémoire. Les fiches trouvées sont
 *   ensuite enrichies (titre exact, affiche TMDB, année) via la page publique.
 *
 *   - Nombre de sitemaps découvert dynamiquement (sitemap-4, -5... gérés seuls).
 *   - Index persisté sur disque : redémarrage instantané, survit à une panne du site.
 *   - Rafraîchissement automatique toutes les 6 h ; l'ancien index est conservé si
 *     le nouveau semble incomplet (jamais de régression).
 */
import fs from 'fs';
import path from 'path';

const FS_BASE = 'https://french-stream.net';
const INDEX_FILE = path.resolve('data/fs_sitemap_index.json');
const REFRESH_MS = 6 * 60 * 60 * 1000;
const MIN_VALID_ENTRIES = 5000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface FsIndexEntry {
  id: string;           // newsid
  path: string;         // "/15140996-tulsa-king-saison-4-2022.html"
  title: string;        // titre déduit du slug (fallback)
  tokens: string[];     // tokens normalisés du titre
  compact: string;      // titre normalisé sans espaces
  base: string;         // titre normalisé sans "saison N" / année
  isSeries: boolean;
  season?: number;
  year?: number;
  lastmod?: string;
}

export interface FsSearchHit extends FsIndexEntry { score: number; }

export interface FsEnriched {
  newsId: string;
  url: string;
  title: string;
  seriesBaseTitle: string;
  year: number;
  poster: string;
  isSeries: boolean;
  seasonNumber?: number;
}

let entries: FsIndexEntry[] = [];
let byId = new Map<string, FsIndexEntry>();
let builtAt = 0;
let lastError = '';
let refreshing: Promise<void> | null = null;
const enrichCache = new Map<string, { data: FsEnriched; at: number }>();

// ---------- Normalisation ----------
const STOP = new Set(['film', 'streaming', 'complet', 'vf', 'vostfr', 'serie', 'series', 'en', 'html']);

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
/** Version "slug French-Stream" : les caractères accentués sont SUPPRIMÉS (maître -> matre). */
function dropAccented(s: string): string {
  return s.replace(/[^\x00-\x7F]/g, '');
}
function normText(s: string): string {
  return stripAccents(String(s || '').toLowerCase())
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseEntry(loc: string, lastmod?: string): FsIndexEntry | null {
  const m = loc.match(/^https?:\/\/[^/]+(\/(\d+)-([^/]+?)\.html)$/i);
  if (!m) return null;
  const [, p, id, rawSlug] = m;
  let slug = rawSlug
    .toLowerCase()
    .replace(/-(?:film-)?(?:en-)?streaming(?:-complet)?(?:-vf)?(?:-vostfr)?$/i, '')
    .replace(/-(?:complet|vf|vostfr|vo|hd|4k|gratuit)+$/i, '');

  // Match "-saison-N" anywhere in the slug (handles -saison-1-streaming-complet-vf-vostfr, -saison-2-partie-2, -saison-3-en-streaming, etc.)
  const seasonM = slug.match(/(?:^|-)saison-(\d+)(?:-(\d{4}))?/i);
  let season: number | undefined;
  let year: number | undefined;
  let baseSlug = slug;
  if (seasonM) {
    season = parseInt(seasonM[1], 10);
    if (seasonM[2]) year = parseInt(seasonM[2], 10);
    baseSlug = slug.slice(0, seasonM.index).replace(/-+$/, '');
  }
  const trailingYearM = !year ? baseSlug.match(/-(19\d{2}|20\d{2})$/) : null;
  if (trailingYearM) {
    year = parseInt(trailingYearM[1], 10);
  }
  const words = baseSlug.split('-').filter(Boolean);
  const tokens = words.filter(w => !STOP.has(w));
  const base = tokens.join(' ');
  if (!base && !season) return null;
  const pretty = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return {
    id,
    path: p,
    title: season ? `${pretty} - Saison ${season}` : pretty,
    tokens,
    compact: tokens.join(''),
    base,
    isSeries: Boolean(season) || /(?:^|-)serie(?:-|$)/i.test(slug),
    season,
    year,
    lastmod,
  };
}

// ---------- Réseau ----------
async function httpGet(url: string, timeoutMs = 45000): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'fr-FR,fr;q=0.9' },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
    return await r.text();
  } finally {
    clearTimeout(t);
  }
}

function setIndex(list: FsIndexEntry[], at: number) {
  // Plus récents d'abord (newsid décroissant) pour départager les scores égaux
  list.sort((a, b) => Number(b.id) - Number(a.id));
  entries = list;
  byId = new Map(list.map(e => [e.id, e]));
  builtAt = at;
}

async function buildFromSitemaps(): Promise<FsIndexEntry[]> {
  const indexXml = await httpGet(`${FS_BASE}/sitemap.xml`, 20000);
  let childUrls = [...indexXml.matchAll(/<sitemap>[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
  if (childUrls.length === 0 && /<urlset/i.test(indexXml)) childUrls = [`${FS_BASE}/sitemap.xml`];
  if (childUrls.length === 0) throw new Error('sitemap.xml ne contient aucun sous-sitemap');

  const seen = new Set<string>();
  const out: FsIndexEntry[] = [];
  for (const u of childUrls) {
    let xml = '';
    for (let attempt = 1; attempt <= 3 && !xml; attempt++) {
      try { xml = await httpGet(u); } catch (e: any) {
        if (attempt === 3) console.warn(`[FS-Index] Échec ${u}: ${e.message}`);
        else await new Promise(r => setTimeout(r, 1500 * attempt));
      }
    }
    if (!xml) continue;
    for (const m of xml.matchAll(/<url>\s*<loc>\s*([^<\s]+)\s*<\/loc>(?:\s*<lastmod>\s*([^<\s]+)\s*<\/lastmod>)?/g)) {
      const e = parseEntry(m[1], m[2]);
      if (e && !seen.has(e.id)) { seen.add(e.id); out.push(e); }
    }
  }
  return out;
}

export async function refreshFrenchStreamIndex(force = false): Promise<void> {
  if (refreshing) return refreshing;
  if (!force && entries.length > 0 && Date.now() - builtAt < REFRESH_MS) return;
  refreshing = (async () => {
    const t0 = Date.now();
    try {
      const list = await buildFromSitemaps();
      if (list.length < MIN_VALID_ENTRIES && entries.length >= MIN_VALID_ENTRIES) {
        throw new Error(`index incomplet (${list.length} fiches) — ancien index conservé (${entries.length})`);
      }
      if (list.length === 0) throw new Error('aucune fiche trouvée dans les sitemaps');
      setIndex(list, Date.now());
      lastError = '';
      try {
        fs.mkdirSync(path.dirname(INDEX_FILE), { recursive: true });
        const tmp = INDEX_FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify({ builtAt, entries: list.map(e => [e.id, e.path, e.lastmod || '']) }));
        fs.renameSync(tmp, INDEX_FILE);
      } catch (we: any) { console.warn('[FS-Index] Sauvegarde disque impossible:', we.message); }
      console.log(`[FS-Index] ${list.length} fiches indexées en ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    } catch (e: any) {
      lastError = e.message;
      console.warn('[FS-Index] Rafraîchissement échoué:', e.message);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

function loadFromDisk() {
  try {
    if (!fs.existsSync(INDEX_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf-8'));
    const list: FsIndexEntry[] = [];
    for (const [id, p, lm] of raw.entries || []) {
      const e = parseEntry(`${FS_BASE}${p}`, lm || undefined);
      if (e && e.id === id) list.push(e);
    }
    if (list.length) {
      setIndex(list, Number(raw.builtAt) || 0);
      console.log(`[FS-Index] ${list.length} fiches chargées depuis le disque`);
    }
  } catch (e: any) {
    console.warn('[FS-Index] Lecture disque impossible:', e.message);
  }
}

let started = false;
export function startFrenchStreamIndex() {
  if (started) return;
  started = true;
  loadFromDisk();
  void refreshFrenchStreamIndex(false);
  setInterval(() => void refreshFrenchStreamIndex(true), REFRESH_MS).unref?.();
}

/** Garantit un index utilisable (attend la 1re construction si nécessaire). */
export async function ensureFrenchStreamIndex(maxWaitMs = 60000): Promise<boolean> {
  if (entries.length > 0) {
    if (Date.now() - builtAt > REFRESH_MS) void refreshFrenchStreamIndex(false);
    return true;
  }
  const p = refreshFrenchStreamIndex(true);
  await Promise.race([p, new Promise(r => setTimeout(r, maxWaitMs))]);
  return entries.length > 0;
}

export function frenchStreamIndexStatus() {
  return {
    entries: entries.length,
    series: entries.reduce((n, e) => n + (e.isSeries ? 1 : 0), 0),
    builtAt: builtAt ? new Date(builtAt).toISOString() : null,
    ageMinutes: builtAt ? Math.round((Date.now() - builtAt) / 60000) : null,
    refreshing: Boolean(refreshing),
    lastError: lastError || null,
    method: 'sitemaps officiels french-stream.net (recherche locale)',
  };
}

// ---------- Recherche ----------
export function searchFrenchStreamIndex(
  query: string,
  opts: { mediaType?: 'all' | 'movie' | 'series' | string } = {}
): FsSearchHit[] {
  const q = String(query || '').trim();
  if (!q || entries.length === 0) return [];
  const mediaType = opts.mediaType || 'all';

  // URL French-Stream ou newsid collé directement
  const idM = q.match(/french-stream\.[a-z]+\/(\d+)-/i) || q.match(/newsid=(\d+)/i) || q.match(/^(\d{2,9})$/);
  if (idM && byId.has(idM[1])) return [{ ...byId.get(idM[1])!, score: 1000 }];

  // Saison demandée explicitement ("tulsa king saison 2" / "s2")
  const seasonQ = q.match(/\b(?:saison|season|s)\s*0*(\d{1,2})\b/i);
  const wantedSeason = seasonQ ? parseInt(seasonQ[1], 10) : undefined;
  const yearQ = q.match(/\b(19\d{2}|20\d{2})\b/);
  const wantedYear = yearQ ? parseInt(yearQ[1], 10) : undefined;

  let core = q;
  if (seasonQ) core = core.replace(seasonQ[0], ' ');
  const lowered = core.toLowerCase();
  const tokA = normText(lowered).split(' ').filter(Boolean);
  const tokB = normText(dropAccented(lowered.replace(/[’'`]/g, ''))).split(' ').filter(Boolean);
  // tokens significatifs (on retire l'année si autre chose existe)
  const qTokens = tokA.filter(t => !(wantedYear && t === String(wantedYear) && tokA.length > 1));
  if (qTokens.length === 0) return [];
  const variantsFor = (i: number) => {
    const v = new Set<string>([qTokens[i]]);
    if (tokB[i]) v.add(tokB[i]);
    return [...v].filter(Boolean);
  };
  const qBase = qTokens.join(' ');
  const qCompactA = qTokens.join('');
  const qCompactB = tokB.filter(t => !(wantedYear && t === String(wantedYear) && tokB.length > 1)).join('');

  const hits: FsSearchHit[] = [];
  for (const e of entries) {
    if (mediaType === 'movie' && e.isSeries) continue;
    if (mediaType === 'series' && !e.isSeries) continue;

    let score = 0;
    let allMatched = true;
    for (let i = 0; i < qTokens.length; i++) {
      const vars = variantsFor(i);
      let best = 0;
      for (const v of vars) {
        if (e.tokens.includes(v)) { best = Math.max(best, 3); break; }
        if (v.length >= 2 && e.tokens.some(t => t.startsWith(v))) best = Math.max(best, 2);
        else if (v.length >= 4 && e.compact.includes(v)) best = Math.max(best, 1);
      }
      if (best === 0) { allMatched = false; break; }
      score += best;
    }
    if (!allMatched) {
      // tolérance apostrophes/espaces : "dun" vs "d un", "spiderman" vs "spider man"
      if ((qCompactA.length >= 4 && e.compact.includes(qCompactA)) || (qCompactB.length >= 4 && e.compact.includes(qCompactB))) {
        score = qTokens.length * 2;
      } else continue;
    }

    if (e.base === qBase || e.compact === qCompactA || e.compact === qCompactB) score += 12;
    else if (e.base.startsWith(qBase + ' ') || e.compact.startsWith(qCompactA)) score += 5;
    score -= Math.max(0, e.tokens.length - qTokens.length) * 0.35; // titres plus longs = moins pertinents
    if (wantedSeason !== undefined) score += e.season === wantedSeason ? 8 : -6;
    if (wantedYear !== undefined && e.year === wantedYear) score += 3;
    hits.push({ ...e, score });
  }

  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // même série : saisons dans l'ordre ; sinon plus récent d'abord
    if (a.isSeries && b.isSeries && a.base === b.base) return (a.season || 0) - (b.season || 0);
    return Number(b.id) - Number(a.id);
  });
  return hits;
}

// ---------- Enrichissement (titre exact, affiche, année) ----------
function decodeHtml(s: string): string {
  return s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
}

export async function enrichFrenchStreamHit(hit: FsIndexEntry): Promise<FsEnriched> {
  const cached = enrichCache.get(hit.id);
  if (cached && Date.now() - cached.at < 24 * 3600 * 1000) return cached.data;

  const url = `${FS_BASE}${hit.path}`;
  let title = hit.title;
  let poster = '';
  let year = hit.year || 0;
  try {
    const html = await httpGet(url, 12000);
    const og = (html.match(/property=["']og:title["']\s+content=["']([^"']+)/i) || [])[1];
    const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
    const h1Text = h1 ? decodeHtml(h1.replace(/<span[\s\S]*?<\/span>/gi, '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() : '';
    title = decodeHtml((og || h1Text || title).trim()) || title;
    poster = (html.match(/<img[^>]+src=["']([^"']+)["'][^>]*class=["'][^"']*dvd-thumbnail/i) ||
              html.match(/class=["'][^"']*dvd-thumbnail[^"']*["'][^>]*src=["']([^"']+)["']/i) ||
              html.match(/<img[^>]+src=["'](https:\/\/image\.tmdb\.org\/[^"']+)["']/i) || [])[1] || '';
    if (poster && !/^https?:/i.test(poster)) poster = `${FS_BASE}${poster.startsWith('/') ? '' : '/'}${poster}`;
    const y = (html.match(/xfname=date-de-sortie[^"']*xf=(\d{4})/i) || html.match(/<title>[^<]*\((\d{4})\)/i) || [])[1];
    if (y) year = parseInt(y, 10);
  } catch {
    /* fallback sur les données du slug */
  }
  const isSeries = hit.isSeries || /saison\s*\d+/i.test(title);
  const seasonNumber = hit.season || (title.match(/saison\s*(\d+)/i) ? parseInt(title.match(/saison\s*(\d+)/i)![1], 10) : undefined);
  const data: FsEnriched = {
    newsId: hit.id,
    url,
    title,
    seriesBaseTitle: isSeries ? title.replace(/\s*-\s*saison\s*\d+.*$/i, '').replace(/\s*saison\s*\d+.*$/i, '').trim() : title,
    year: year || new Date().getFullYear(),
    poster,
    isSeries,
    seasonNumber,
  };
  enrichCache.set(hit.id, { data, at: Date.now() });
  if (enrichCache.size > 5000) enrichCache.delete(enrichCache.keys().next().value as string);
  return data;
}

export async function enrichFrenchStreamHits(hits: FsIndexEntry[], concurrency = 6): Promise<FsEnriched[]> {
  const out: FsEnriched[] = new Array(hits.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, hits.length) }, async () => {
    while (i < hits.length) {
      const idx = i++;
      out[idx] = await enrichFrenchStreamHit(hits[idx]);
    }
  }));
  return out;
}

/**
 * Returns up to `limit` distinct, newest French-Stream candidates from the 51k sitemap index
 * for high-speed 500–1000 mass scraping (auto-deduplicating series by base title and skipping
 * items already present in the catalog).
 */
export function getFrenchStreamMassCandidates(options: {
  mediaType?: 'all' | 'movie' | 'series';
  limit?: number;
  query?: string;
  excludeNewsIds?: Set<string>;
  excludeNormTitles?: Set<string>;
}): FsIndexEntry[] {
  const mediaType = options.mediaType || 'all';
  const limit = Math.max(1, Math.min(2000, Number(options.limit || 500)));
  const excludeIds = options.excludeNewsIds || new Set<string>();
  const excludeTitles = options.excludeNormTitles || new Set<string>();
  const q = (options.query || '').trim();

  const pool: FsIndexEntry[] = q
    ? searchFrenchStreamIndex(q, { mediaType })
    : [...entries].sort((a, b) => Number(b.id) - Number(a.id));

  const seenSeriesBase = new Set<string>();
  const selected: FsIndexEntry[] = [];

  for (const e of pool) {
    if (mediaType === 'movie' && e.isSeries) continue;
    if (mediaType === 'series' && !e.isSeries) continue;
    if (excludeIds.has(e.id)) continue;

    const normBase = (e.base || e.compact || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normBase) continue;
    if (excludeTitles.has(normBase)) continue;

    if (e.isSeries) {
      if (seenSeriesBase.has(normBase)) continue;
      seenSeriesBase.add(normBase);
    }

    selected.push(e);
    if (selected.length >= limit) break;
  }

  return selected;
}
