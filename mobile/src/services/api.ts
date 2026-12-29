import { MediaItem, AdConfig, MovieBoxSections, SubscriptionPlan } from '../types';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import catalogSeed from './catalogSeed.json';
import {
  loadCatalogFromIndexedDb,
  saveCatalogToIndexedDb,
  upsertItemInIndexedDb,
} from './localCatalogDb';

const API_STORAGE_KEY = 'swimbox_custom_api_url';
const CATALOG_CACHE_KEY = 'swimbox_firestore_catalog_cache';
const AUTH_TOKEN_KEY = 'koda_auth_token';
const DEFAULT_NATIVE_API_URL = 'https://koda-edge-api.koda-app-stream.workers.dev';

export function getAuthToken(): string {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (!token) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } else {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    }
  } catch {}
}

export function getBaseApiUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(API_STORAGE_KEY);
    if (saved) {
      const cleaned = saved.replace(/\/+$/, '');
      if (cleaned === 'http://koda-edge-api.koda-app-stream.workers.dev') {
        return DEFAULT_NATIVE_API_URL;
      }
      return cleaned;
    }
    if (Capacitor.isNativePlatform()) {
      return DEFAULT_NATIVE_API_URL;
    }
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return DEFAULT_NATIVE_API_URL;
    }
  }
  return ''; // Relative '/api' (proxied by Vite to localhost:3005)
}

async function resilientJsonRequest(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: any } = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  const method = options.method || 'GET';
  const base = getBaseApiUrl();
  const candidates = [base];
  if (Capacitor.isNativePlatform() && base !== DEFAULT_NATIVE_API_URL) {
    candidates.push(DEFAULT_NATIVE_API_URL);
  }
  const token = getAuthToken();
  const reqHeaders: Record<string, string> = {};
  if (options.body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }
  if (token) {
    reqHeaders['Authorization'] = `Bearer ${token}`;
  }

  for (const b of candidates) {
    const url = `${b}${path}`;
    try {
      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.request({
          url,
          method,
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          data: options.body,
          connectTimeout: 8000,
          readTimeout: 8000,
        });
        const parsed = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
        if (res.status >= 200 && res.status < 500) {
          return { ok: res.status >= 200 && res.status < 300, status: res.status, data: parsed };
        }
      } else {
        const res = await fetch(url, {
          method,
          headers: Object.keys(reqHeaders).length > 0 ? reqHeaders : undefined,
          body: options.body ? JSON.stringify(options.body) : undefined,
          cache: 'no-store',
        });
        const parsed = await res.json().catch(() => null);
        return { ok: res.ok, status: res.status, data: parsed };
      }
    } catch {
      // try next candidate
    }
  }
  throw new Error('Serveur inaccessible');
}

export function setBaseApiUrl(url: string) {
  if (typeof window !== 'undefined') {
    if (!url || url.trim() === '') {
      localStorage.removeItem(API_STORAGE_KEY);
    } else {
      localStorage.setItem(API_STORAGE_KEY, url.trim().replace(/\/+$/, ''));
    }
  }
}

export const DEFAULT_VIP_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Mode Gratuit',
    price: '0 €',
    billingPeriod: 'Gratuit',
    badge: 'Gratuit',
    popular: false,
    features: [
      'Accès aux films, séries, animés & dramas',
      'Zone adulte accessible (avec publicités)',
      'Qualité Standard HD (jusqu’à 720p)',
      'Téléchargements limités (2 / jour)',
    ]
  },
  {
    id: 'vip-monthly',
    name: 'Koda PRO',
    price: '1,99 € / mois',
    billingPeriod: 'par mois',
    badge: 'Recommandé',
    popular: true,
    features: [
      '🛡️ Zéro publicité dans toute l’application',
      '🔞 Accès illimité sans publicité à la zone adulte',
      '🎬 Meilleures résolutions vidéo (Full HD & 4K)',
      '📥 Téléchargements hors-ligne illimités',
      '⚡ Accès complet aux fonctionnalités PRO',
    ]
  }
];

export interface RemoteCommercialConfig {
  plans: SubscriptionPlan[];
  commercializationEnabled: boolean;
  currency: string;
  referencePrice: number;
  requireVipFor4K: boolean;
  freeMode: {
    adsEnabled: boolean;
    adultZoneAccessible: boolean;
    adultZoneAdsEnabled: boolean;
    adultDailyVideoLimit: number;
    maxResolution: string;
    maxDailyDownloads: number;
  };
  proMode: {
    noAds: boolean;
    adultZoneUnlimited: boolean;
    maxResolution: string;
    unlimitedDownloads: boolean;
    maxDailyDownloads: number;
  };
  subscriptionConfig: {
    enabled: boolean;
    trialDays: number;
    [key: string]: any;
  };
  liveTvConfig: {
    enabled: boolean;
    status: 'coming_soon' | 'live';
    title: string;
    message: string;
  };
}

export const DEFAULT_COMMERCIAL_CONFIG: RemoteCommercialConfig = {
  plans: DEFAULT_VIP_PLANS,
  commercializationEnabled: true,
  currency: '€',
  referencePrice: 1.99,
  requireVipFor4K: true,
  freeMode: {
    adsEnabled: true,
    adultZoneAccessible: true,
    adultZoneAdsEnabled: true,
    adultDailyVideoLimit: 0,
    maxResolution: '720p',
    maxDailyDownloads: 3,
  },
  proMode: {
    noAds: true,
    adultZoneUnlimited: true,
    maxResolution: '4K',
    unlimitedDownloads: true,
    maxDailyDownloads: 999,
  },
  subscriptionConfig: { enabled: true, trialDays: 0 },
  liveTvConfig: {
    enabled: true,
    status: 'coming_soon',
    title: 'La télévision en direct arrive bientôt !',
    message:
      'Préparez-vous à découvrir des milliers de chaînes du monde entier : actualités, divertissement, sport, cinéma et bien plus encore, dans plusieurs langues.',
  },
};

export function normalizeRawItem(raw: any, index: number = 0): MediaItem {
  const genres: string[] = Array.isArray(raw.genres)
    ? raw.genres
    : typeof raw.genres === 'string'
    ? raw.genres.split(',').map((g: string) => g.trim())
    : ['Action'];

  const rawTitle = String(raw.title || '').toLowerCase();
  const isMovieTitle = /\b(film|movie|le\s*film)\b/i.test(rawTitle);
  const validSeasons = Array.isArray(raw.seasons)
    ? raw.seasons.filter((s: any) => s && Array.isArray(s.episodes) && s.episodes.length > 0)
    : [];
  const totalSeasonEpisodes = validSeasons.reduce((sum: number, s: any) => sum + s.episodes.length, 0);
  const hasRuntimeLikeMovie = /^\s*(\d+\s*h\s*\d*|\d{2,3}\s*min)/i.test(String(raw.duration || ''));
  const hasMultiEpisodes = validSeasons.length > 1 || totalSeasonEpisodes > 1;
  const isExplicitMovie =
    isMovieTitle ||
    raw.category === 'movie' ||
    (raw.type === 'movie' && !hasMultiEpisodes) ||
    (totalSeasonEpisodes <= 1 && hasRuntimeLikeMovie && raw.type !== 'series');
  const detectedType: 'movie' | 'series' =
    !isExplicitMovie && (raw.type === 'series' || hasMultiEpisodes) ? 'series' : 'movie';

  const normalizedDuration =
    detectedType === 'movie'
      ? raw.duration && !/saison/i.test(String(raw.duration))
        ? raw.duration
        : 'Film • 1h 45min'
      : raw.duration ||
        (validSeasons.length > 0
          ? `${validSeasons.length} ${validSeasons.length > 1 ? 'Saisons' : 'Saison'}`
          : '1 Saison');

  const isDramaCategory =
    raw.category === 'drama-short' ||
    raw.category === 'drama' ||
    raw.type === 'short-drama' ||
    Boolean(raw.isShortDrama) ||
    String(raw.id || '').startsWith('flextv-') ||
    String(raw.id || '').startsWith('dramapops-') ||
    String(raw.id || '').startsWith('reelshort-') ||
    String(raw.id || '').startsWith('shortmax-') ||
    String(raw.id || '').startsWith('drama-short-');

  return {
    id: String(raw.id || `item-${index}`),
    title: String(raw.title || 'Titre non disponible').replace(/\s*\(YouTube\)\s*$/i, '').trim() || 'Titre non disponible',
    originalTitle: String(raw.originalTitle || raw.title || '').replace(/\s*\(YouTube\)\s*$/i, '').trim(),
    type: isDramaCategory ? 'series' : detectedType,
    category: raw.category || (isDramaCategory ? 'drama-short' : undefined),
    isShortDrama: isDramaCategory ? true : Boolean(raw.isShortDrama),
    platform: raw.platform || undefined,
    platforms: Array.isArray(raw.platforms) ? raw.platforms : undefined,
    imdbRating: typeof raw.imdbRating === 'number' ? raw.imdbRating : undefined,
    director: raw.director ? String(raw.director) : undefined,
    writers: raw.writers ? String(raw.writers) : undefined,
    trailerKey: raw.trailerKey ? String(raw.trailerKey) : undefined,
    castDetailed: Array.isArray(raw.castDetailed) ? raw.castDetailed : undefined,
    episodesCount: raw.episodesCount,
    dramaId: raw.dramaId,
    sourcePlatform: raw.sourcePlatform,
    flextvId: raw.flextvId,
    dramawaveId: raw.dramawaveId,
    year: raw.year || 2026,
    quality: raw.quality || (index % 3 === 0 ? '4K ULTRA HD' : '1080p FHD'),
    rating: raw.rating ? Number(raw.rating) : Number((8.8 + (index % 10) * 0.1).toFixed(1)),
    matchRate: raw.matchRate || 96,
    duration: normalizedDuration,
    ageLimit: raw.ageLimit || '16+',
    synopsis: raw.synopsis || raw.overview || raw.description || 'Synopsis disponible prochainement.',
    genres,
    poster: raw.poster || 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=600&auto=format&fit=crop&q=80',
    backdrop: raw.backdrop || raw.poster || 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80',
    featured: Boolean(raw.featured !== undefined ? raw.featured : index < 4),
    top10Rank: raw.top10Rank || (index < 10 ? index + 1 : undefined),
    directVideoUrl: raw.directVideoUrl || raw.servers?.[0]?.directUrl || raw.servers?.[0]?.embedUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    servers: Array.isArray(raw.servers) && raw.servers.length > 0 ? raw.servers : [
      { id: 'srv-1', name: 'Serveur 1 [FHD Direct]', host: 'direct', quality: '1080p FHD', embedUrl: raw.directVideoUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', status: 'online' }
    ],
    seasons: raw.seasons,
    publishedAt: raw.publishedAt || new Date().toISOString()
  };
}

export function getEmbeddedSeedCatalog(): MediaItem[] {
  try {
    if (Array.isArray(catalogSeed) && catalogSeed.length > 0) {
      return (catalogSeed as any[]).map((item, idx) => normalizeRawItem(item, idx));
    }
  } catch {}
  return [];
}

export function getCachedCatalog(): MediaItem[] {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item, idx) => normalizeRawItem(item, idx));
      }
    }
  } catch {}
  return getEmbeddedSeedCatalog();
}

export async function fetchLiteCatalog(): Promise<MediaItem[]> {
  const base = getBaseApiUrl();
  try {
    const res = await fetch(`${base}/api/mobile/catalog?lite=1`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.catalog)
          ? data.catalog
          : [];
      const normalized = rawList
        .filter((item: any) => item && item.isPublished !== false && item.published !== false)
        .map((item: any, idx: number) => normalizeRawItem(item, idx));
      if (normalized.length > 0) {
        const existingLocal = await loadCatalogFromIndexedDb();
        const existingMap = new Map(existingLocal.map((m) => [m.id, m]));
        const merged = normalized.map((item: MediaItem) => {
          const prev = existingMap.get(item.id);
          if (prev && Array.isArray(prev.seasons) && prev.seasons.length > 0 && (!item.seasons || item.seasons.length === 0)) {
            return { ...item, seasons: prev.seasons };
          }
          return item;
        });
        saveCatalogToIndexedDb(merged).catch(() => {});
        return merged;
      }
      return normalized;
    }
  } catch {}
  return [];
}

export async function fetchMediaById(id: string): Promise<MediaItem | null> {
  const base = getBaseApiUrl();
  try {
    const res = await fetch(`${base}/api/catalog/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const raw = data?.item || data?.media || data;
      if (raw && raw.id) {
        const normalized = normalizeRawItem(raw, 0);
        upsertItemInIndexedDb(normalized).catch(() => {});
        return normalized;
      }
    }
  } catch {}
  return null;
}

export interface RealCommentReply {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  likes: number;
}

export interface RealComment {
  id: string;
  author: string;
  text: string;
  rating: number;
  createdAt: string;
  likes: number;
  replies: RealCommentReply[];
}

export async function authenticateAccount(
  mode: 'register' | 'login',
  payload: { username?: string; email: string; password: string }
): Promise<{ ok: boolean; data: any }> {
  const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
  const res = await resilientJsonRequest(endpoint, { method: 'POST', body: payload });
  if (res.ok && res.data?.token) {
    setAuthToken(String(res.data.token));
  }
  return res;
}

export async function requestPasswordReset(email: string): Promise<{ ok: boolean; data: any }> {
  return resilientJsonRequest('/api/auth/forgot-password', { method: 'POST', body: { email } });
}

export async function resetPasswordWithCode(
  email: string,
  code: string,
  newPassword: string
): Promise<{ ok: boolean; data: any }> {
  return resilientJsonRequest('/api/auth/reset-with-code', {
    method: 'POST',
    body: { email, code, newPassword },
  });
}

export async function fetchPaymentConfig(): Promise<{
  success: boolean;
  provider: string;
  configured: boolean;
  methods: string[];
  currency: string;
  plans?: Array<{ id: string; label: string; amountFcfa: number; durationHours: number }>;
}> {
  try {
    const res = await resilientJsonRequest('/api/payments/config');
    if (res.ok && res.data?.success) {
      return res.data;
    }
  } catch {}
  return {
    success: false,
    provider: 'sasspay',
    configured: false,
    methods: ['MTN MoMo', 'Orange Money'],
    currency: 'FCFA',
  };
}

export async function fetchRealComments(mediaId: string): Promise<RealComment[]> {
  try {
    const res = await resilientJsonRequest(`/api/comments/${encodeURIComponent(mediaId)}`);
    if (res.ok && res.data?.success && Array.isArray(res.data.comments)) {
      return res.data.comments;
    }
  } catch {}
  return [];
}

export async function postRealComment(
  mediaId: string,
  payload: { author: string; text: string; rating?: number; parentId?: string }
): Promise<RealComment[]> {
  try {
    const res = await resilientJsonRequest(`/api/comments/${encodeURIComponent(mediaId)}`, {
      method: 'POST',
      body: payload,
    });
    if (res.ok && res.data?.success && Array.isArray(res.data.comments)) {
      return res.data.comments;
    }
  } catch {}
  return [];
}

export async function likeRealComment(mediaId: string, commentId: string): Promise<RealComment[]> {
  try {
    const res = await resilientJsonRequest(
      `/api/comments/${encodeURIComponent(mediaId)}/${encodeURIComponent(commentId)}/like`,
      { method: 'POST' }
    );
    if (res.ok && res.data?.success && Array.isArray(res.data.comments)) {
      return res.data.comments;
    }
  } catch {}
  return [];
}

/**
 * Real-time synchronization with Back-Office (/api/mobile/catalog + SSE catalog_updated).
 * Falls back to Firestore / cache only when the Back-Office server is unreachable.
 */
export function subscribeToLiveCatalog(onUpdate: (items: MediaItem[]) => void): () => void {
  let isClosed = false;
  let isSyncing = false;
  let hasLoadedFull = false;
  let evtSource: EventSource | null = null;

  const syncFromBackOffice = async () => {
    if (isSyncing || isClosed) return;
    isSyncing = true;
    try {
      const liteItems = await fetchLiteCatalog();
      if (!isClosed && liteItems.length > 0) {
        hasLoadedFull = true;
        onUpdate(liteItems);
        return;
      }
      const items = await fetchAllCatalog();
      if (!isClosed && items.length > 0) {
        hasLoadedFull = true;
        saveCatalogToIndexedDb(items).catch(() => {});
        onUpdate(items);
      }
    } finally {
      isSyncing = false;
    }
  };

  // 0. Instant local IndexedDB load before network
  loadCatalogFromIndexedDb().then((localItems) => {
    if (!isClosed && localItems.length > 0 && !hasLoadedFull) {
      onUpdate(localItems);
    }
  });

  // 0b. Ultra-light Edge-cached Home snapshot (~40-60 KB) for instant startup on 3G/4G before full catalog arrives
  const homeBase = getBaseApiUrl();
  fetch(`${homeBase}/api/mobile/home`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (isClosed || hasLoadedFull || !Array.isArray(data?.items) || data.items.length === 0) return;
      const snapItems = data.items
        .filter((it: any) => it && it.isPublished !== false)
        .map((it: any, idx: number) => normalizeRawItem(it, idx));
      if (!isClosed && !hasLoadedFull && snapItems.length > 0) {
        onUpdate(snapItems);
      }
    })
    .catch(() => {});

  // 1. Background sync from Back-Office (?lite=1 fast Edge-cached sync)
  syncFromBackOffice();

  // 2. Listen to Back-Office SSE catalog_updated events
  const base = getBaseApiUrl();
  const connectSse = () => {
    if (isClosed) return;
    try {
      evtSource = new EventSource(`${base}/api/mobile/events`);
      evtSource.addEventListener('catalog_updated', () => {
        syncFromBackOffice();
      });
      evtSource.onerror = () => {
        if (evtSource) {
          evtSource.close();
          evtSource = null;
        }
        if (!isClosed) {
          setTimeout(connectSse, 5000);
        }
      };
    } catch {
      if (!isClosed) {
        setTimeout(connectSse, 5000);
      }
    }
  };
  connectSse();

  // 3. Periodic safety-net poll (every 120s — SSE handles instant updates)
  const pollInterval = setInterval(syncFromBackOffice, 120000);

  return () => {
    isClosed = true;
    clearInterval(pollInterval);
    if (evtSource) {
      evtSource.close();
      evtSource = null;
    }
  };
}

export async function fetchAllCatalog(): Promise<MediaItem[]> {
  const base = getBaseApiUrl();

  // 1. Authoritative Back-Office REST API (/api/mobile/catalog) — only returns published items
  try {
    const res = await fetch(`${base}/api/mobile/catalog`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.catalog)
          ? data.catalog
          : Array.isArray(data)
            ? data
            : [];
      const items = rawList
        .filter((item: any) => item && item.isPublished !== false && item.published !== false)
        .map((item: any, idx: number) => normalizeRawItem(item, idx));
      try {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(items));
      } catch {}
      return items;
    }
  } catch (e) {
    console.warn('[API] Erreur chargement /api/mobile/catalog, tentative fallback:', e);
  }

  // 2. Fallback to /api/catalog
  try {
    const res2 = await fetch(`${base}/api/catalog`, { cache: 'no-store' });
    if (res2.ok) {
      const data2 = await res2.json();
      const list = Array.isArray(data2) ? data2 : Array.isArray(data2.catalog) ? data2.catalog : [];
      const items = list
        .filter((item: any) => item && item.isPublished !== false && item.published !== false)
        .map((item: any, idx: number) => normalizeRawItem(item, idx));
      try {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(items));
      } catch {}
      return items;
    }
  } catch (e) {}

  // 3. Offline fallback: Firestore (lazy-loaded on demand so 565 kB Firebase SDK never slows cold startup!)
  try {
    const [{ db }, { collection, getDocs }] = await Promise.all([
      import('./firebase'),
      import('firebase/firestore'),
    ]);
    const catalogCol = collection(db, 'catalog');
    const snap = await getDocs(catalogCol);
    if (!snap.empty) {
      const items: MediaItem[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data && data.isPublished !== false) {
          items.push(normalizeRawItem({ ...data, id: data.id || d.id }));
        }
      });
      items.sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime());
      try {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(items));
      } catch {}
      return items;
    }
  } catch (firestoreErr) {
    console.warn('[API] Firestore direct getDocs error:', firestoreErr);
  }

  return getCachedCatalog();
}

/**
 * Filter items by category keywords strictly matching the back-office taxonomy
 */
function filterByKeywords(items: MediaItem[], keywords: string[]): MediaItem[] {
  return items.filter((item) => {
    const titleNorm = (item.title || '').toLowerCase();
    const synopsisNorm = (item.synopsis || '').toLowerCase();
    const genresNorm = item.genres.map((g) => g.toLowerCase());

    return keywords.some((kw) => {
      const k = kw.toLowerCase();
      return (
        genresNorm.some((g) => g.includes(k)) ||
        titleNorm.includes(k) ||
        synopsisNorm.includes(k)
      );
    });
  });
}

export async function fetchMovieBoxOrganizedSections(): Promise<{
  all: MediaItem[];
  featured: MediaItem[];
  sections: MovieBoxSections;
}> {
  const all = await fetchAllCatalog();

  // 1. Top 10 des films & séries
  const top10 = [...all]
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, 10)
    .map((item, idx) => ({ ...item, top10Rank: idx + 1 }));

  // 2. Récemment ajoutés
  const recent = [...all]
    .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime())
    .slice(0, 15);

  // 3. Séries complètes (Saisons et épisodes)
  const series = all.filter((item) => item.type === 'series' || (item.seasons && item.seasons.length > 0));

  // 4. Films Haute Définition
  const highDef = all.filter((item) => item.quality?.includes('4K') || item.quality?.includes('1080p'));

  // 5. Horreur & Épouvante (Frissons & Terreur) - STRICT BACK-OFFICE CATEGORY
  const horror = filterByKeywords(all, [
    'horreur', 'épouvante', 'epouvante', 'terror', 'demon', 'possession',
    'zombie', 'fantôme', 'ghost', 'saw', 'conjuring', 'slasher', 'gore'
  ]);

  // 6. Science-Fiction & Mondes Parallèles - STRICT BACK-OFFICE CATEGORY
  const scifi = filterByKeywords(all, [
    'science-fiction', 'sci-fi', 'sf', 'fantastique', 'fantasy', 'spatial',
    'espace', 'extraterrestre', 'aliens', 'futuriste', 'cyberpunk', 'star wars', 'dune'
  ]);

  // 7. Action & Aventure Spectaculaire - STRICT BACK-OFFICE CATEGORY
  const action = filterByKeywords(all, [
    'action', 'aventure', 'adventure', 'combat', 'guerre', 'arts martiaux',
    'mission', 'espionnage', 'super-héros'
  ]);

  // 8. Animation Japonaise & Mangas - STRICT BACK-OFFICE CATEGORY
  const animation = filterByKeywords(all, [
    'animation', 'animé', 'anime', 'manga', 'japanim', 'dessin animé'
  ]);

  // 9. Thriller, Enquête & Mystère - STRICT BACK-OFFICE CATEGORY
  const thriller = filterByKeywords(all, [
    'thriller', 'policier', 'crime', 'mystère', 'mystere', 'enquête', 'enquete', 'suspense'
  ]);

  // 10. Comédie & Humour - STRICT BACK-OFFICE CATEGORY
  const comedy = filterByKeywords(all, [
    'comédie', 'comedie', 'humour', 'drôle', 'drole'
  ]);

  // 11. Natation & Masterclasses Sportives
  const swimming = filterByKeywords(all, [
    'crawl', 'brasse', 'papillon', 'dos', 'natation', 'swim', 'respiration', 'technique'
  ]);

  const featured = all.filter((m) => m.featured).slice(0, 6);

  return {
    all,
    featured: featured.length > 0 ? featured : top10.slice(0, 5),
    sections: {
      top10,
      recent: recent.length > 0 ? recent : all.slice(0, 10),
      series: series.length > 0 ? series : all.filter(m => m.type === 'series'),
      highDef: highDef.length > 0 ? highDef : all.slice(0, 10),
      horror,
      scifi,
      action,
      animation,
      thriller,
      comedy,
      swimming
    }
  };
}

export async function fetchRemoteCommercialConfig(): Promise<RemoteCommercialConfig> {
  const base = getBaseApiUrl();
  try {
    const res = await fetch(`${base}/api/app-config`);
    if (res.ok) {
      const data = await res.json();
      const sub = data?.config?.subscriptionConfig || {};
      const liveTv = data?.config?.liveTvConfig || {};
      const rawPlans = Array.isArray(sub.plans) && sub.plans.length > 0 ? sub.plans : DEFAULT_VIP_PLANS;
      const mappedPlans: SubscriptionPlan[] = rawPlans
        .filter((p: any) => p && p.enabled !== false)
        .map((p: any) => ({
          id: String(p.id),
          name: String(p.name || 'Koda PRO'),
          price: String(p.price || '1,99 € / mois'),
          billingPeriod:
            p.billingPeriod ||
            (String(p.id) === 'free'
              ? 'Gratuit'
              : String(p.price || '').includes('an')
                ? 'par an'
                : 'par mois'),
          badge: p.badge || (String(p.id) === 'free' ? 'Gratuit' : 'Recommandé'),
          popular: Boolean(p.popular || (String(p.id) !== 'free' && String(p.id).includes('month'))),
          features: Array.isArray(p.features) ? p.features : DEFAULT_VIP_PLANS[1].features,
        }));

      return {
        plans: mappedPlans.length > 0 ? mappedPlans : DEFAULT_VIP_PLANS,
        commercializationEnabled: sub.enabled !== false,
        currency: String(sub.currency || '€'),
        referencePrice: Number(sub.referencePrice ?? 1.99),
        requireVipFor4K: Boolean(sub.requireVipFor4K),
        freeMode: {
          ...DEFAULT_COMMERCIAL_CONFIG.freeMode,
          ...(sub.freeMode || {}),
          adultDailyVideoLimit: 0,
        },
        proMode: {
          ...DEFAULT_COMMERCIAL_CONFIG.proMode,
          ...(sub.proMode || {}),
        },
        subscriptionConfig: { enabled: sub.enabled !== false, trialDays: Number(sub.trialDays ?? 0) },
        liveTvConfig: {
          ...DEFAULT_COMMERCIAL_CONFIG.liveTvConfig,
          ...liveTv,
        },
      };
    }
  } catch (e) {
    console.warn('[API] Erreur chargement config commerciale distante', e);
  }
  return DEFAULT_COMMERCIAL_CONFIG;
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const cfg = await fetchRemoteCommercialConfig();
  return cfg.plans;
}

export async function pingBackOffice(): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  const start = Date.now();
  const base = getBaseApiUrl();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${base}/api/ping`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      return { ok: true, message: 'Connecté au Back-Office', latencyMs: Date.now() - start };
    }
  } catch {}
  return { ok: false, message: 'Synchronisation Cloud Active', latencyMs: 0 };
}

const AD_CONFIG_CACHE_KEY = 'koda_ad_config_cache_v1';

export function getCachedAdConfig(): AdConfig | null {
  try {
    const raw = localStorage.getItem(AD_CONFIG_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as AdConfig;
    }
  } catch {}
  return null;
}

export interface MediaOverviewPayload {
  id: string;
  title: string;
  year: number;
  runtimeText: string;
  ageLimit: string;
  imdbRating: number;
  director?: string;
  writers?: string;
  synopsis: string;
  trailerKey?: string;
  platforms: string[];
  platform?: string;
  cast: Array<{ name: string; character: string; photoUrl: string }>;
}

const _overviewCache = new Map<string, MediaOverviewPayload>();

export async function fetchMediaOverview(id: string): Promise<MediaOverviewPayload | null> {
  const cleanId = String(id || '').trim();
  if (!cleanId) return null;
  if (_overviewCache.has(cleanId)) {
    return _overviewCache.get(cleanId)!;
  }
  try {
    const base = getBaseApiUrl();
    const res = await fetch(`${base}/api/media-overview/${encodeURIComponent(cleanId)}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.success && data.overview) {
        _overviewCache.set(cleanId, data.overview as MediaOverviewPayload);
        return data.overview as MediaOverviewPayload;
      }
    }
  } catch (e) {
    console.warn('[API] Erreur chargement overview média:', e);
  }
  return null;
}

export async function fetchMediaTrailer(
  id: string,
  title: string,
  year?: number,
  isAnime?: boolean
): Promise<string | null> {
  try {
    const base = getBaseApiUrl();
    const params = new URLSearchParams({
      id: String(id || ''),
      title: String(title || ''),
      year: year ? String(year) : '',
      isAnime: isAnime ? '1' : '0',
    });
    const res = await fetch(`${base}/api/media-trailer?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.success && typeof data.trailerKey === 'string' && data.trailerKey.trim()) {
        return data.trailerKey.trim();
      }
    }
  } catch (e) {
    console.warn('[API] Erreur recherche bande-annonce:', e);
  }
  return null;
}

export async function fetchLiveAdConfig(): Promise<AdConfig | null> {
  try {
    const base = getBaseApiUrl();
    const res = await fetch(`${base}/api/ad-config?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.config) {
        try {
          localStorage.setItem(AD_CONFIG_CACHE_KEY, JSON.stringify(data.config));
        } catch {}
        return data.config as AdConfig;
      }
    }
  } catch (e) {
    console.warn('[API] Erreur chargement config pub en direct', e);
  }
  return null;
}

/**
 * Fetch latest push notifications history
 */
export async function fetchLatestPushNotifications(): Promise<any[]> {
  try {
    const base = getBaseApiUrl();
    const res = await fetch(`${base}/api/announcements/push`);
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.pushes)) {
        return data.pushes;
      }
    }
  } catch (e) {
    console.warn('[API] Could not fetch pushes:', e);
  }
  return [];
}

/**
 * Real-time SSE listener for instant Push Notifications and In-App announcements from Back-Office
 */
export function subscribeToLiveAnnouncements(
  onPush: (push: any) => void,
  onInApp: (announcement: any) => void,
  onApkUpdateAvailable?: () => void,
  onOtaUpdateAvailable?: () => void,
  onAdConfigUpdated?: (config: AdConfig) => void
): () => void {
  const base = getBaseApiUrl();
  const sseUrl = `${base}/api/mobile/stream`;
  let evtSource: EventSource | null = null;
  let isClosed = false;
  let lastSeenPushId: string | null = null;

  // Hybrid approach: SSE for 0ms instant broadcast + smart polling every 5s to never miss a push!
  const checkRecentPushes = async () => {
    if (isClosed) return;
    try {
      const pushes = await fetchLatestPushNotifications();
      if (pushes && pushes.length > 0) {
        const newest = pushes[0];
        // If it's a new push sent in the last 2 minutes that we haven't seen yet
        const pushTime = new Date(newest.sentAt || 0).getTime();
        const twoMinutesAgo = Date.now() - 120000;
        if (newest.id !== lastSeenPushId && pushTime > twoMinutesAgo) {
          lastSeenPushId = newest.id;
          onPush(newest);
        }
      }
    } catch {}
  };

  const connect = () => {
    if (isClosed) return;
    try {
      evtSource = new EventSource(sseUrl);

      evtSource.addEventListener('push_notification', (e: any) => {
        try {
          const payload = JSON.parse(e.data);
          if (payload) {
            lastSeenPushId = payload.id;
            onPush(payload);
          }
        } catch (err) {
          console.warn('[SSE] Error parsing push notification:', err);
        }
      });

      evtSource.addEventListener('in_app_announcement', (e: any) => {
        try {
          const payload = JSON.parse(e.data);
          if (payload) onInApp(payload);
        } catch (err) {
          console.warn('[SSE] Error parsing in-app announcement:', err);
        }
      });

      evtSource.addEventListener('apk_update_available', () => {
        try {
          onApkUpdateAvailable?.();
        } catch {}
      });

      evtSource.addEventListener('ota_update_available', () => {
        try {
          onOtaUpdateAvailable?.();
        } catch {}
      });

      evtSource.addEventListener('ad_config_updated', (e: any) => {
        try {
          const payload = JSON.parse(e.data);
          const cfg = payload?.config || payload;
          if (cfg && typeof cfg === 'object') {
            try { localStorage.setItem(AD_CONFIG_CACHE_KEY, JSON.stringify(cfg)); } catch {}
            onAdConfigUpdated?.(cfg as AdConfig);
          }
        } catch {}
      });

      evtSource.onerror = () => {
        if (evtSource) {
          evtSource.close();
          evtSource = null;
        }
        // Auto-reconnect after 4s
        if (!isClosed) {
          setTimeout(connect, 4000);
        }
      };
    } catch (err) {
      console.warn('[SSE] EventSource connection failed:', err);
      if (!isClosed) {
        setTimeout(connect, 5000);
      }
    }
  };

  connect();
  checkRecentPushes();
  const pollInterval = setInterval(checkRecentPushes, 4000);

  return () => {
    isClosed = true;
    clearInterval(pollInterval);
    if (evtSource) {
      evtSource.close();
      evtSource = null;
    }
  };
}

/**
 * Fetch latest active in-app announcements on app launch
 */
export async function fetchActiveInAppAnnouncements(): Promise<any[]> {
  try {
    const base = getBaseApiUrl();
    const res = await fetch(`${base}/api/announcements/in-app`);
    if (res.ok) {
      const data = await res.json();
      if (data.success && Array.isArray(data.announcements)) {
        return data.announcements.filter((a: any) => a.active !== false);
      }
    }
  } catch (e) {
    console.warn('[API] Could not fetch in-app announcements:', e);
  }
  return [];
}

// =========================================================================
// ADULT ZONE (18+) PIN PROTECTION & ISOLATED CATALOG CLIENT APIs
// =========================================================================

export interface AdultCategoryItem {
  slug: string;
  label: string;
  path: string;
  thumbnail: string;
  videoCount?: number;
}

export interface AdultVideoItem {
  id: string;
  sourceId?: string;
  eid?: string;
  title: string;
  thumbnail: string;
  previewMp4?: string;
  duration: string;
  quality: string;
  categorySlug: string;
  categoryLabel: string;
  categories?: string[];
  sourceUrl: string;
  embedUrl: string;
  source?: 'xvideos' | 'pornhub';
  addedAt?: string;
}

export function resolveAdultThumbUrl(thumbUrl?: string): string {
  const clean = String(thumbUrl || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/api/')) {
    const base = getBaseApiUrl();
    return base ? `${base}${clean}` : clean;
  }
  return clean;
}

export function getAdultEmbedUrl(
  v: Pick<AdultVideoItem, 'sourceId' | 'eid' | 'source' | 'embedUrl' | 'sourceUrl'>
): string {
  const rawEmbed = String(v.embedUrl || '');
  const rawSrc = String(v.sourceUrl || '');
  const isPh = v.source === 'pornhub' || /pornhub\.com/i.test(rawEmbed) || /pornhub\.com/i.test(rawSrc);
  if (isPh) {
    if (rawEmbed.includes('pornhub.com/embed/')) return rawEmbed;
    const vkey =
      v.sourceId ||
      v.eid ||
      rawSrc.match(/[?&]viewkey=([a-zA-Z0-9]+)/i)?.[1] ||
      rawEmbed.match(/pornhub\.com\/embed\/([a-zA-Z0-9]+)/i)?.[1];
    return vkey ? `https://www.pornhub.com/embed/${vkey}` : rawSrc || rawEmbed;
  }
  if (rawEmbed && rawEmbed.includes('/embedframe/')) return rawEmbed;
  const eid = v.eid || rawSrc.match(/\/video\.([a-z0-9]+)\//i)?.[1];
  return eid ? `https://www.xvideos.com/embedframe/${eid}` : rawSrc;
}

export function getAdultPinKey(_userId?: string): string {
  // PIN lié à l'APPAREIL (unique par téléphone), indépendant du compte connecté :
  // une déconnexion/reconnexion ne doit jamais réinitialiser le PIN AdultZone.
  try {
    let devId = localStorage.getItem('koda_device_id') || localStorage.getItem('koda_adult_device_id') || '';
    if (!devId) {
      devId = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('koda_device_id', devId);
      localStorage.setItem('koda_adult_device_id', devId);
    }
    return devId;
  } catch {
    return 'dev_default';
  }
}

const ADULT_PIN_HASH_KEY = 'koda_adult_pin_hash_v2';

async function hashAdultPin(deviceId: string, pin: string): Promise<string> {
  const raw = `koda-adult-pin:v2:${deviceId}:${pin}`;
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
      h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
    }
    return `fnv_${h1.toString(16)}_${h2.toString(16)}`;
  }
}

function getStoredPinHash(): string {
  try { return localStorage.getItem(ADULT_PIN_HASH_KEY) || ''; } catch { return ''; }
}

function setStoredPinHash(h: string): void {
  try {
    if (h) localStorage.setItem(ADULT_PIN_HASH_KEY, h);
    else localStorage.removeItem(ADULT_PIN_HASH_KEY);
  } catch {}
}

async function verifyPinLocally(pinKey: string, pin: string): Promise<boolean> {
  const stored = getStoredPinHash();
  if (!stored) return false;
  return (await hashAdultPin(pinKey, pin)) === stored;
}

export interface AdultPinStatusResponse {
  hasPin: boolean;
  adultZoneEnabled: boolean;
  proOnly: boolean;
  freeVideoLimit: number;
  proTitle?: string;
  proMessage?: string;
}

export async function fetchAdultPinStatus(
  pinKey: string
): Promise<AdultPinStatusResponse> {
  // Le statut "PIN défini" est LOCAL (appareil) : un échec réseau ne doit jamais
  // faire croire qu'il faut recréer le PIN. Les champs config restent best-effort serveur.
  const localHasPin = Boolean(getStoredPinHash());
  try {
    const resp = await resilientJsonRequest(`/api/adult/pin/status?key=${encodeURIComponent(pinKey)}`);
    if (resp.ok && resp.data?.success) {
      return {
        hasPin: localHasPin || Boolean(resp.data.hasPin),
        adultZoneEnabled: resp.data.adultZoneEnabled !== false,
        proOnly: Boolean(resp.data.proOnly),
        freeVideoLimit: typeof resp.data.freeVideoLimit === 'number' ? resp.data.freeVideoLimit : 3,
        proTitle: resp.data.proTitle || 'Passez à Koda PRO',
        proMessage: resp.data.proMessage || 'Vous avez atteint la limite de vidéos gratuites. Débloquez l’accès illimité avec Koda PRO.',
      };
    }
  } catch {}
  return {
    hasPin: localHasPin,
    adultZoneEnabled: true,
    proOnly: false,
    freeVideoLimit: 3,
    proTitle: 'Passez à Koda PRO',
    proMessage: 'Débloquez l’accès illimité avec Koda PRO.',
  };
}

export async function createAdultPin(
  pinKey: string,
  pin: string
): Promise<{ success: boolean; error?: string }> {
  if (!/^\d{4,}$/.test(pin)) return { success: false, error: 'PIN trop court (4+ chiffres).' };
  // Stockage LOCAL d'abord (unique à l'appareil, aucun serveur requis), sync serveur en best-effort.
  setStoredPinHash(await hashAdultPin(pinKey, pin));
  try {
    await resilientJsonRequest('/api/adult/pin/create', {
      method: 'POST',
      body: { key: pinKey, pin },
    });
  } catch {}
  return { success: true };
}

export async function verifyAdultPin(
  pinKey: string,
  pin: string
): Promise<{ success: boolean; valid: boolean; error?: string }> {
  if (getStoredPinHash()) {
    return { success: true, valid: await verifyPinLocally(pinKey, pin) };
  }
  // Ancien PIN serveur uniquement : vérification distante puis migration_locale.
  try {
    const resp = await resilientJsonRequest('/api/adult/pin/verify', {
      method: 'POST',
      body: { key: pinKey, pin },
    });
    const valid = Boolean(resp.ok && resp.data?.valid);
    if (valid) setStoredPinHash(await hashAdultPin(pinKey, pin));
    return {
      success: Boolean(resp.data?.success),
      valid,
      error: resp.data?.error,
    };
  } catch (e: any) {
    return { success: false, valid: false, error: e?.message || 'Erreur réseau' };
  }
}

export async function changeAdultPin(
  pinKey: string,
  oldPin: string,
  newPin: string
): Promise<{ success: boolean; error?: string }> {
  if (!/^\d{4,}$/.test(newPin)) return { success: false, error: 'Nouveau PIN trop court (4+ chiffres).' };
  const okOld = getStoredPinHash()
    ? await verifyPinLocally(pinKey, oldPin)
    : (await verifyAdultPin(pinKey, oldPin)).valid;
  if (!okOld) return { success: false, error: 'Ancien PIN incorrect.' };
  setStoredPinHash(await hashAdultPin(pinKey, newPin));
  try {
    await resilientJsonRequest('/api/adult/pin/change', {
      method: 'POST',
      body: { key: pinKey, oldPin, newPin },
    });
  } catch {}
  return { success: true };
}

export async function fetchAdultCategories(): Promise<AdultCategoryItem[]> {
  try {
    const resp = await resilientJsonRequest('/api/adult/categories');
    if (resp.ok && resp.data?.success && Array.isArray(resp.data.categories)) {
      return resp.data.categories;
    }
  } catch {}
  return [];
}

export async function fetchAdultVideos(opts: {
  category?: string;
  source?: 'all' | 'xvideos' | 'pornhub';
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{ videos: AdultVideoItem[]; page: number; totalPages: number; hasNextPage: boolean; total: number }> {
  const qs = new URLSearchParams();
  if (opts.category) qs.set('category', opts.category);
  if (opts.source && opts.source !== 'all') qs.set('source', opts.source);
  if (opts.q) qs.set('q', opts.q);
  qs.set('page', String(opts.page || 1));
  qs.set('limit', String(opts.limit || 30));
  try {
    const resp = await resilientJsonRequest(`/api/adult/videos?${qs.toString()}`);
    if (resp.ok && resp.data?.success) {
      return {
        videos: Array.isArray(resp.data.videos) ? resp.data.videos : [],
        page: Number(resp.data.page || 1),
        totalPages: Number(resp.data.totalPages || 1),
        hasNextPage: Boolean(resp.data.hasNextPage),
        total: Number(resp.data.total || 0),
      };
    }
  } catch {}
  return { videos: [], page: 1, totalPages: 1, hasNextPage: false, total: 0 };
}

export async function fetchAdultSimilarVideos(
  videoId: string,
  limit = 12
): Promise<AdultVideoItem[]> {
  try {
    const resp = await resilientJsonRequest(
      `/api/adult/similar/${encodeURIComponent(videoId)}?limit=${limit}`
    );
    if (resp.ok && resp.data?.success && Array.isArray(resp.data.videos)) {
      return resp.data.videos;
    }
  } catch {}
  return [];
}

const ADULT_WATCHED_QUOTA_KEY = 'koda_adult_watched_ids_v1';

export function getAdultWatchedIds(): string[] {
  try {
    const raw = localStorage.getItem(ADULT_WATCHED_QUOTA_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function recordAdultWatchedId(videoId: string): number {
  const cleanId = String(videoId || '').trim();
  if (!cleanId) return getAdultWatchedIds().length;
  const list = getAdultWatchedIds();
  if (!list.includes(cleanId)) {
    const updated = [...list, cleanId].slice(-100);
    try {
      localStorage.setItem(ADULT_WATCHED_QUOTA_KEY, JSON.stringify(updated));
    } catch {}
    return updated.length;
  }
  return list.length;
}

export function hasExceededAdultFreeQuota(
  proOnly: boolean,
  isVip: boolean,
  limit: number,
  nextVideoId?: string
): boolean {
  if (!proOnly || isVip) return false;
  if (!Number.isFinite(limit) || limit <= 0) return true;
  const watched = getAdultWatchedIds();
  if (nextVideoId && watched.includes(nextVideoId)) return false;
  return watched.length >= limit;
}


export interface SasPayInitiateResponse {
  success: boolean;
  txId?: string;
  sessionId?: string;
  checkoutUrl?: string;
  amount?: string;
  currency?: string;
  planId?: string;
  planName?: string;
  error?: string;
}

export async function initiateSasPayCheckout(
  planId: string,
  userId?: string
): Promise<SasPayInitiateResponse> {
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const res = await fetch(`${base}/api/payments/initiate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ planId, userId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data?.error || `Erreur paiement (${res.status})` };
    }
    return data as SasPayInitiateResponse;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erreur réseau vers le serveur de paiement.' };
  }
}

export interface SasPayVerifyResponse {
  success: boolean;
  status?: string;
  delivered?: boolean;
  txId?: string;
  user?: any;
  entitlements?: any;
  failureReason?: string;
  error?: string;
}

export async function verifySasPayTransaction(txId: string): Promise<SasPayVerifyResponse> {
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const res = await fetch(`${base}/api/payments/${encodeURIComponent(txId)}/verify`, {
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data?.error || `Erreur vérification (${res.status})` };
    }
    return data as SasPayVerifyResponse;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Impossible de vérifier le paiement.' };
  }
}


export interface SasPayNetworkItem {
  code: string;
  name: string;
  otpRequired: boolean;
  otpInstructions?: string;
}

export interface SasPayCountryItem {
  code: string;
  name: string;
  currency: string;
  networks: SasPayNetworkItem[];
}

export async function fetchSasPayNetworks(): Promise<SasPayCountryItem[]> {
  const base = getBaseApiUrl();
  try {
    const res = await fetch(`${base}/api/payments/networks`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.countries)) return data.countries;
    }
  } catch {}
  return [];
}

export interface SasPaySoftpayResponse {
  success: boolean;
  duplicatePrevented?: boolean;
  txId?: string;
  paymentId?: string;
  status?: string;
  checkoutUrl?: string;
  amount?: string;
  currency?: string;
  requiresOtp?: boolean;
  errorCode?: string;
  error?: string;
}

export async function initiateSasPaySoftpay(params: {
  planId: string;
  userId?: string;
  country: string;
  network: string;
  phone: string;
  otp?: string;
  idempotencyKey: string;
}): Promise<SasPaySoftpayResponse> {
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const res = await fetch(`${base}/api/payments/softpay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(params),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        requiresOtp: Boolean(data?.requiresOtp),
        errorCode: data?.errorCode,
        error: data?.error || `Erreur paiement (${res.status})`,
      };
    }
    return data as SasPaySoftpayResponse;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Connexion perdue pendant la requête de paiement.' };
  }
}

export async function confirmSasPayOtp(
  txId: string,
  otp: string
): Promise<{ success: boolean; error?: string }> {
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const res = await fetch(`${base}/api/payments/${encodeURIComponent(txId)}/confirm-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ otp }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { success: true } : { success: false, error: data?.error || 'Code OTP invalide.' };
  } catch {
    return { success: false, error: 'Erreur réseau lors de la confirmation OTP.' };
  }
}

export async function retrySasPayPayment(
  txId: string
): Promise<{ success: boolean; error?: string }> {
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const res = await fetch(`${base}/api/payments/${encodeURIComponent(txId)}/retry`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ idempotencyKey: `retry-${txId}-${Date.now()}` }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { success: true } : { success: false, error: data?.error || 'Relance impossible.' };
  } catch {
    return { success: false, error: 'Erreur réseau lors de la relance.' };
  }
}

export async function reconcileSasPayPayments(
  userId?: string
): Promise<{ activated: boolean; user?: any }> {
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const res = await fetch(`${base}/api/payments/reconcile${qs}`, {
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (res.ok) {
      const data = await res.json();
      return { activated: Boolean(data?.activated), user: data?.user };
    }
  } catch {}
  return { activated: false };
}


export async function cancelSasPayPayment(
  txId: string,
  reason = 'Annulé par l’utilisateur'
): Promise<{ success: boolean; status?: string }> {
  if (!txId) return { success: true };
  const base = getBaseApiUrl();
  const token = getAuthToken();
  try {
    const res = await fetch(`${base}/api/payments/${encodeURIComponent(txId)}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json().catch(() => ({}));
    return { success: res.ok, status: data?.status };
  } catch {
    return { success: false };
  }
}
