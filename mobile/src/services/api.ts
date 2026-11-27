import { MediaItem, AdConfig, MovieBoxSections, SubscriptionPlan } from '../types';
import { Capacitor } from '@capacitor/core';
import { db } from './firebase';
import { collection, onSnapshot, getDocs } from 'firebase/firestore';

const API_STORAGE_KEY = 'swimbox_custom_api_url';
const CATALOG_CACHE_KEY = 'swimbox_firestore_catalog_cache';
const DEFAULT_NATIVE_API_URL = 'http://192.168.8.108:3005';

export function getBaseApiUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(API_STORAGE_KEY);
    if (saved) return saved.replace(/\/+$/, '');
    if (Capacitor.isNativePlatform()) {
      return DEFAULT_NATIVE_API_URL;
    }
  }
  return ''; // Relative '/api' (proxied by Vite to localhost:3005)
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
    name: 'Standard Gratuit',
    price: '0€',
    billingPeriod: 'Pour toujours',
    badge: 'Actuel',
    popular: false,
    features: [
      'Qualité Standard HD 720p',
      'Accès au catalogue de base',
      'Publicités vidéo actives',
      '1 écran simultané',
      'Lecture en streaming uniquement'
    ]
  },
  {
    id: 'vip-monthly',
    name: 'Pass VIP Illimité',
    price: '4,99€',
    billingPeriod: 'par mois',
    badge: 'Le Plus Populaire',
    popular: true,
    features: [
      '🛡️ 100% ZÉRO PUBLICITÉ GARANTIE',
      'Qualité 4K Ultra HD & Dolby Atmos',
      'Serveurs VIP Dédiés ultra-rapides',
      'Téléchargement hors-ligne illimité',
      'Multi-écrans (jusqu\'à 4 appareils simultanés)',
      'Accès anticipé aux nouveaux films & séries'
    ]
  },
  {
    id: 'vip-yearly',
    name: 'Pass VIP Annuel',
    price: '39,99€',
    billingPeriod: 'par an (2 mois offerts)',
    badge: 'Meilleure Offre',
    popular: false,
    features: [
      '🛡️ 100% ZÉRO PUBLICITÉ GARANTIE',
      'Qualité 4K Ultra HD & Son Cinéma',
      'Tous les avantages VIP Mensuel',
      'Économisez 33% sur l\'année',
      'Badge VIP exclusif sur votre profil',
      'Support prioritaire 24/7'
    ]
  }
];

export function normalizeRawItem(raw: any, index: number = 0): MediaItem {
  const genres: string[] = Array.isArray(raw.genres)
    ? raw.genres
    : typeof raw.genres === 'string'
    ? raw.genres.split(',').map((g: string) => g.trim())
    : ['Action'];

  const rawTitle = String(raw.title || '').toLowerCase();
  const isMovieTitle = /\b(film|movie|le\s*film)\b/i.test(rawTitle);
  const hasGenuineSeasons = Array.isArray(raw.seasons) && raw.seasons.length > 0 && raw.seasons.some((s: any) => Array.isArray(s.episodes) && s.episodes.length > 0);
  const detectedType: 'movie' | 'series' = (!isMovieTitle && (raw.type === 'series' || hasGenuineSeasons)) ? 'series' : 'movie';

  return {
    id: String(raw.id || `item-${index}`),
    title: raw.title || 'Titre non disponible',
    originalTitle: raw.originalTitle || raw.title || '',
    type: detectedType,
    year: raw.year || 2026,
    quality: raw.quality || (index % 3 === 0 ? '4K ULTRA HD' : '1080p FHD'),
    rating: raw.rating ? Number(raw.rating) : Number((8.8 + (index % 10) * 0.1).toFixed(1)),
    matchRate: raw.matchRate || 96,
    duration: raw.duration || (raw.type === 'series' ? '3 Saisons' : '1h 48min'),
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
  return [];
}

/**
 * Real-time synchronization with Back-Office (/api/mobile/catalog + SSE catalog_updated).
 * Falls back to Firestore / cache only when the Back-Office server is unreachable.
 */
export function subscribeToLiveCatalog(onUpdate: (items: MediaItem[]) => void): () => void {
  let isClosed = false;
  let evtSource: EventSource | null = null;

  const syncFromBackOffice = async () => {
    const items = await fetchAllCatalog();
    if (!isClosed) {
      onUpdate(items);
    }
  };

  // 1. Immediate sync from Back-Office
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

  // 3. Periodic safety-net poll (every 10s)
  const pollInterval = setInterval(syncFromBackOffice, 10000);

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

  // 3. Offline fallback: Firestore
  try {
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

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  const base = getBaseApiUrl();
  try {
    const res = await fetch(`${base}/api/app-config`);
    if (res.ok) {
      const data = await res.json();
      if (data?.config?.subscriptionConfig?.plans?.length > 0) {
        return data.config.subscriptionConfig.plans.map((p: any) => ({
          id: p.id,
          name: p.name,
          price: p.price || '4,99€',
          billingPeriod: p.price?.includes('an') ? 'par an' : 'par mois',
          badge: p.badge || (p.id.includes('year') ? 'Meilleure Offre' : 'Recommandé'),
          popular: Boolean(p.popular || p.id.includes('month')),
          features: Array.isArray(p.features) ? p.features : [
            '🛡️ 100% SANS PUBLICITÉ',
            'Streaming Haute Définition 4K & Dolby Audio',
            'Téléchargement haute vitesse illimité',
            'Accès immédiat à toutes les nouveautés'
          ]
        }));
      }
    }
  } catch (e) {
    console.warn('[API] Erreur chargement des plans VIP distants', e);
  }
  return DEFAULT_VIP_PLANS;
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

export async function fetchLiveAdConfig(): Promise<AdConfig | null> {
  try {
    const base = getBaseApiUrl();
    const res = await fetch(`${base}/api/ad-config`);
    if (res.ok) {
      const data = await res.json();
      if (data.config) {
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
  onInApp: (announcement: any) => void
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
