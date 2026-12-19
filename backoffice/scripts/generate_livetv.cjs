/**
 * Génère livetv_channels.json (catalogue TV légal FTA) depuis les playlists
 * publiques iptv-org. Filtrage : marques payantes exclues, doublons retirés,
 * test de santé de chaque flux (GET range, timeout 6s, pool 24).
 * Usage : node scripts/generate_livetv.cjs
 * Sortie : backoffice/livetv_channels.json {generatedAt,total,categories,channels[]}
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE_URL = 'https://iptv-org.github.io/iptv';
const OUT = path.resolve(__dirname, '..', 'livetv_channels.json');
const MAX_CANDIDATES = 1500;
const CONCURRENCY = 24;
const TIMEOUT_MS = 6000;

const COUNTRY_SOURCES = [
  'fr', 'be', 'ch', 'ca', 'lu',
  'ci', 'sn', 'cm', 'ml', 'bf', 'bj', 'tg', 'ga', 'cg', 'cd', 'mg', 'ne', 'gn', 'mr', 'dz', 'ma', 'tn',
  'gb', 'us', 'de', 'es', 'it', 'pt', 'nl', 'qa', 'ae', 'sa', 'jp', 'kr', 'au', 'br', 'mx', 'tr', 'in',
  'za', 'ng', 'ke', 'eg', 'gh', 'rw', 'tz', 'ug', 'ao', 'mz', 'et', 'sd', 'ly', 'zm', 'zw', 'mw',
  'na', 'bw', 'so', 'dj', 'bi', 'gm', 'sl', 'lr', 'td', 'cf', 'ss', 'er', 'km', 'mu', 'gw', 'st', 'cv',
];
const CATEGORY_SOURCES = ['news', 'sports', 'movies', 'entertainment', 'documentary', 'music', 'series', 'kids', 'animation'];
const AFRICA = new Set(['ci', 'sn', 'cm', 'ml', 'bf', 'bj', 'tg', 'ga', 'cg', 'cd', 'mg', 'ne', 'gn', 'mr', 'dz', 'ma', 'tn', 'eg', 'ng', 'ke', 'za', 'gh', 'rw', 'tz', 'ug', 'ao', 'mz', 'sn', 'so', 'et', 'sd', 'ly', 'dj', 'bi']);
const FRANCOPHONE = new Set(['fr', 'be', 'ch', 'ca', 'lu', 'mc', 'ci', 'sn', 'cm', 'ml', 'bf', 'bj', 'tg', 'ga', 'cg', 'cd', 'mg', 'ne', 'gn', 'mr', 'dz', 'ma', 'tn']);
const COUNTRY_NAMES = {
  fr: 'France', be: 'Belgique', ch: 'Suisse', ca: 'Canada', lu: 'Luxembourg',
  ci: "Côte d'Ivoire", sn: 'Sénégal', cm: 'Cameroun', ml: 'Mali', bf: 'Burkina Faso',
  bj: 'Bénin', tg: 'Togo', ga: 'Gabon', cg: 'Congo', cd: 'RD Congo', mg: 'Madagascar',
  ne: 'Niger', gn: 'Guinée', mr: 'Mauritanie', dz: 'Algérie', ma: 'Maroc', tn: 'Tunisie',
  gb: 'Royaume-Uni', us: 'États-Unis', de: 'Allemagne', es: 'Espagne', it: 'Italie',
  pt: 'Portugal', nl: 'Pays-Bas', qa: 'Qatar', ae: 'Émirats arabes', sa: 'Arabie saoudite',
  jp: 'Japon', kr: 'Corée du Sud', au: 'Australie', br: 'Brésil', mx: 'Mexique', tr: 'Turquie', in: 'Inde',
  za: 'Afrique du Sud', ng: 'Nigeria', ke: 'Kenya', eg: 'Égypte', gh: 'Ghana', rw: 'Rwanda',
  tz: 'Tanzanie', ug: 'Ouganda', ao: 'Angola', mz: 'Mozambique', et: 'Éthiopie', sd: 'Soudan',
  ly: 'Libye', zm: 'Zambie', zw: 'Zimbabwe', mw: 'Malawi', na: 'Namibie', bw: 'Botswana',
  so: 'Somalie', dj: 'Djibouti', bi: 'Burundi', gm: 'Gambie', sl: 'Sierra Leone', lr: 'Liberia',
  td: 'Tchad', cf: 'Centrafrique', ss: 'Soudan du Sud', er: 'Érythrée', km: 'Comores', mu: 'Maurice',
  gw: 'Guinée-Bissau', st: 'Sao Tomé', cv: 'Cap-Vert',
};
const PAY_BRANDS = /canal\s*\+|beIN|sky\s+sports|rmc\s+sport|eurosport|dazn|\bhbo\b|showtime|starz|movistar|osn\s+sports|ssc\s+sports|arena\s+sport/i;
const ADULT = /xxx|porn|adulte|\b18\+/i;
const POPULAR = [
  'france 2', 'france 3', 'france 4', 'france 5', 'arté', 'arte', 'bfm tv', 'lci',
  'france 24', 'euronews', 'tv5monde', 'africa 24', 'rti 1', 'rti1', 'nci', 'public sénat',
  'lcp', 'culturebox', 'france info', 'al jazeera', 'bbc news', 'cnn international',
  '2stv', 'télé sud', 'africa n°1', 'novelas', 'trace', 'planète+', 'mylt', 'lrt',
];
const CAT_KEYWORDS = [
  ['Infos', /info|news|journal|actualit/i],
  ['Sport', /sport|football|foot\b|nba|ligue|tennis|athl[eé]/i],
  ['Cinéma & Séries', /cin[eé]ma|movie|film|s[eé]rie/i],
  ['Musique', /music|musique|radio/i],
  ['Documentaire', /document|d[eé]couverte|plan[eè]te|natgeo|wild/i],
];

function parseM3U(text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  let cur = null;
  for (const line of lines) {
    if (line.startsWith('#EXTINF')) {
      const attrs = {};
      for (const m of line.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[m[1]] = m[2];
      const comma = line.indexOf(',');
      cur = {
        name: (comma >= 0 ? line.slice(comma + 1) : '').trim(),
        logo: attrs['tvg-logo'] || '',
        tvgId: attrs['tvg-id'] || '',
        group: attrs['group-title'] || '',
        url: '',
      };
    } else if (cur && line.trim() && !line.startsWith('#')) {
      cur.url = line.trim();
      if (cur.name && cur.url) out.push(cur);
      cur = null;
    }
  }
  return out;
}

async function fetchText(url, timeoutMs = 30000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'KodaLiveTV/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function healthCheck(url) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) KodaLiveTV', Range: 'bytes=0-2048' },
      redirect: 'follow',
    });
    if (res.status !== 200 && res.status !== 206) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (url.toLowerCase().includes('.m3u8')) {
      const body = await res.text().catch(() => '');
      return body.includes('#EXTM3U') || ct.includes('mpegurl') || ct.includes('octet-stream');
    }
    return ct.includes('video') || ct.includes('mpegurl') || ct.includes('octet-stream') || ct.includes('text/plain');
  } catch {
    return false;
  }
}

function slug(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

function classify(ch) {
  const cats = new Set();
  if ((ch.srcCats || []).includes('entertainment')) cats.add('Divertissement');
  if ((ch.srcCats || []).includes('kids')) cats.add('Jeunesse');
  const hay = `${ch.name} ${ch.group}`;
  if (ch.srcCats.includes('news') || /info|news|journal/i.test(hay)) cats.add('Infos');
  if (ch.srcCats.includes('sports') || /sport/i.test(hay)) cats.add('Sport');
  if (ch.srcCats.includes('movies') || ch.srcCats.includes('series') || /cin[eé]ma|movie/i.test(hay)) cats.add('Cinéma & Séries');
  if (ch.srcCats.includes('animation') || /anime|manga|anim[eé]|cartoon/i.test(hay)) cats.add('Animés & Mangas');
  if (ch.srcCats.includes('music')) cats.add('Musique');
  if (ch.srcCats.includes('documentary')) cats.add('Documentaire');
  for (const [cat, re] of CAT_KEYWORDS) if (re.test(hay)) cats.add(cat);
  if (ch.country && FRANCOPHONE.has(ch.country)) cats.add('Francophonie');
  if (ch.country && AFRICA.has(ch.country)) cats.add('Monde & Afrique');
  if (/africa|afrique|\brti\b|\bnci\b|2stv|ortm|africable|trace\s+(africa|urban|sport)/i.test(ch.name)) cats.add('Monde & Afrique');
  const low = ch.name.toLowerCase();
  if (POPULAR.some((p) => low.includes(p))) cats.add('Populaires');
  return Array.from(cats);
}

(async () => {
  const started = Date.now();
  const byUrl = new Map();
  const addEntries = (entries, countryCode, srcCat) => {
    for (const e of entries) {
      if (!/^https?:\/\//i.test(e.url)) continue;
      if ((PAY_BRANDS.test(e.name) && !/bein sports news/i.test(e.name)) || ADULT.test(`${e.name} ${e.group}`)) continue;
      const key = e.url;
      const prev = byUrl.get(key);
      if (prev) {
        if (srcCat && !prev.srcCats.includes(srcCat)) prev.srcCats.push(srcCat);
        continue;
      }
      byUrl.set(key, { ...e, country: countryCode || '', srcCats: srcCat ? [srcCat] : [] });
    }
  };

  for (const code of COUNTRY_SOURCES) {
    try {
      const text = await fetchText(`${BASE_URL}/countries/${code}.m3u`);
      const entries = parseM3U(text);
      addEntries(entries, code, '');
      console.log(`pays ${code}: ${entries.length} entrées`);
    } catch (err) {
      console.log(`pays ${code}: ÉCHEC (${err.message})`);
    }
  }
  for (const cat of CATEGORY_SOURCES) {
    try {
      const text = await fetchText(`${BASE_URL}/categories/${cat}.m3u`);
      const entries = parseM3U(text);
      addEntries(entries, '', cat);
      console.log(`catégorie ${cat}: ${entries.length} entrées`);
    } catch (err) {
      console.log(`catégorie ${cat}: ÉCHEC (${err.message})`);
    }
  }

  let candidates = Array.from(byUrl.values());
  const prio = (ch) => {
    let score = 0;
    const low = ch.name.toLowerCase();
    if (POPULAR.some((p) => low.includes(p))) score -= 1000;
    const ci = COUNTRY_SOURCES.indexOf(ch.country);
    if (ci >= 0) score += ci;
    if (ch.srcCats.includes('news')) score -= 250;
    if (ch.srcCats.includes('sports')) score -= 300;
    if (ch.srcCats.includes('movies')) score -= 100;
    if (ch.srcCats.includes('animation')) score -= 150;
    return score;
  };
  candidates.sort((a, b) => prio(a) - prio(b));
  // Sélection équilibrée : quotas par catégorie source, puis remplissage par priorité
  const QUOTAS = { sports: 200, news: 200, movies: 180, entertainment: 160, music: 180, documentary: 120, series: 120, kids: 80, animation: 140 };
  const selected = new Set();
  const counts = {};
  for (const [cat, quota] of Object.entries(QUOTAS)) {
    let taken = 0;
    for (const ch of candidates) {
      if (taken >= quota) break;
      if (ch.srcCats.includes(cat) && !selected.has(ch)) { selected.add(ch); taken++; }
    }
    counts[cat] = taken;
  }
  for (const ch of candidates) {
    if (selected.size >= MAX_CANDIDATES) break;
    selected.add(ch);
  }
  console.log('quotas pris:', counts);
  candidates = Array.from(selected).slice(0, MAX_CANDIDATES);
  console.log(`candidats après dédup/qualification: ${candidates.length} — tests de santé...`);

  const alive = [];
  let idx = 0;
  async function worker() {
    while (idx < candidates.length) {
      const ch = candidates[idx++];
      if (await healthCheck(ch.url)) alive.push(ch);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`flux vivants: ${alive.length}/${candidates.length}`);

  const channels = alive.map((ch) => {
    const baseId = slug(ch.tvgId || `${ch.name}-${ch.country}`);
    const id = `${baseId || 'ch'}-${crypto.createHash('sha1').update(ch.url).digest('hex').slice(0, 6)}`;
    return {
      id,
      name: ch.name,
      logo: ch.logo || '',
      country: ch.country ? (COUNTRY_NAMES[ch.country] || ch.country.toUpperCase()) : '',
      countryCode: ch.country || '',
      categories: classify(ch),
      tvgId: ch.tvgId || '',
      url: ch.url,
    };
  }).sort((a, b) => {
    const pa = a.categories.includes('Populaires') ? 0 : 1;
    const pb = b.categories.includes('Populaires') ? 0 : 1;
    return pa - pb || a.name.localeCompare(b.name, 'fr');
  });

  const catSet = new Set();
  channels.forEach((c) => c.categories.forEach((x) => catSet.add(x)));
  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'iptv-org (chaînes free-to-air seulement)',
    total: channels.length,
    categories: Array.from(catSet),
    channels,
  };
  fs.writeFileSync(OUT, JSON.stringify(payload));
  console.log(`ÉCRIT ${OUT} — ${channels.length} chaînes, ${(fs.statSync(OUT).size / 1024).toFixed(0)} Ko, en ${((Date.now() - started) / 1000).toFixed(0)}s`);
  console.log('catégories:', Array.from(catSet).join(', '));
})().catch((e) => { console.error('GEN ERR', e); process.exit(1); });
