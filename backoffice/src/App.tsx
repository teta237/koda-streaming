import React, { useState, useEffect, useMemo, useRef } from 'react';
import { INITIAL_CATALOG } from './data/catalog';
import { MediaItem, Episode, ServerSource } from './types/streaming';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { MediaCarousel } from './components/MediaCarousel';
import { CustomPlayer } from './components/CustomPlayer';
import { MediaDetailModal } from './components/MediaDetailModal';
import { BackOffice } from './components/BackOffice';
import { StandaloneMobilePlayer } from './components/StandaloneMobilePlayer';
import { Footer } from './components/Footer';
import { CATEGORY_TAXONOMY, normalizeMediaGenres, matchesCategory } from './utils/categoryNormalizer';
import {
  Film,
  Tv,
  Heart,
  CheckCircle2,
  Play,
  Plus,
  Check,
  ShieldCheck,
  ArrowRight,
  Eye,
  SlidersHorizontal,
  Sparkles,
  Flame,
  Skull,
  Ghost
} from 'lucide-react';
import { safeJsonStringify } from './utils/safeJson';
export { safeJsonStringify };

// Helper to strictly sanitize media items and prevent crashes from missing fields or malformed data
export function sanitizeMediaItem(item: any): MediaItem {
  if (!item || typeof item !== 'object') {
    return {
      id: `fs-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      title: 'Titre Indisponible',
      originalTitle: 'Titre Indisponible',
      type: 'movie',
      year: new Date().getFullYear(),
      quality: '1080p FHD',
      rating: 8.5,
      matchRate: 98,
      duration: '1h 40min',
      ageLimit: 'Tous publics',
      synopsis: 'Aucun synopsis disponible.',
      genres: ['Action', 'Drame'],
      languages: ['VF'],
      poster: 'https://images.unsplash.com/photo-1546776310-eef45dd6d63c?w=800&auto=format&fit=crop&q=80',
      backdrop: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80',
      servers: [],
      cast: ['Acteur Principal'],
      director: 'Réalisateur',
      sourceSite: 'french-stream.net',
      isPublished: true,
    };
  }

  const safeGenres = normalizeMediaGenres(item.genres, item.title, item.synopsis);

  const safeLanguages = Array.isArray(item.languages) && item.languages.length > 0
    ? item.languages
    : (typeof item.languages === 'string' ? [item.languages] : ['VF', 'VOSTFR']);

  const safeServers = Array.isArray(item.servers)
    ? item.servers.map((s: any, idx: number) => ({
        id: String(s?.id || `srv-${item.id || Date.now()}-${idx}`),
        name: String(s?.name || `Serveur ${idx + 1}`),
        host: String(s?.host || 'vidzy'),
        quality: String(s?.quality || '1080p FHD'),
        language: String(s?.language || 'VF'),
        embedUrl: String(s?.embedUrl || ''),
        status: s?.status || 'online',
        pingMs: typeof s?.pingMs === 'number' ? s.pingMs : 20
      }))
    : [];

  const safeSeasons = Array.isArray(item.seasons)
    ? item.seasons.map((s: any, sIdx: number) => ({
        seasonNumber: Number(s?.seasonNumber) || (sIdx + 1),
        title: String(s?.title || `Saison ${s?.seasonNumber || (sIdx + 1)}`),
        episodesCount: Array.isArray(s?.episodes) ? s.episodes.length : (s?.episodesCount || 0),
        episodes: Array.isArray(s?.episodes)
          ? s.episodes.map((ep: any, epIdx: number) => ({
              id: String(ep?.id || `ep-${item.id || Date.now()}-s${s?.seasonNumber || (sIdx + 1)}-e${epIdx + 1}`),
              episodeNumber: Number(ep?.episodeNumber) || (epIdx + 1),
              title: String(ep?.title || `Épisode ${ep?.episodeNumber || (epIdx + 1)}`),
              duration: String(ep?.duration || '45min'),
              thumbnail: String(ep?.thumbnail || ''),
              synopsis: String(ep?.synopsis || ''),
              servers: Array.isArray(ep?.servers) && ep.servers.length > 0
                ? ep.servers.map((es: any, esIdx: number) => ({
                    id: String(es?.id || `srv-ep-${esIdx}`),
                    name: String(es?.name || `Serveur ${esIdx + 1}`),
                    host: String(es?.host || 'vidzy'),
                    quality: String(es?.quality || '1080p FHD'),
                    language: String(es?.language || 'VF'),
                    embedUrl: String(es?.embedUrl || ''),
                    status: es?.status || 'online',
                    pingMs: typeof es?.pingMs === 'number' ? es.pingMs : 20
                  }))
                : safeServers
            }))
          : []
      }))
    : undefined;

  return {
    id: String(item.id || `fs-${Date.now()}`),
    title: String(item.title || 'Média sans titre'),
    originalTitle: String(item.originalTitle || item.title || 'Média sans titre'),
    type: item.type === 'series' ? 'series' : 'movie',
    category: item.category || (item.type === 'series' ? 'series' : 'movie'),
    year: Number(item.year) || new Date().getFullYear(),
    quality: (item.quality as any) || '1080p FHD',
    rating: typeof item.rating === 'number' ? item.rating : 8.5,
    matchRate: typeof item.matchRate === 'number' ? item.matchRate : 98,
    duration: String(item.duration || (item.type === 'series' ? 'Série TV' : '1h 45min')),
    ageLimit: String(item.ageLimit || 'Tous publics'),
    synopsis: String(item.synopsis || 'Aucun synopsis disponible.'),
    genres: safeGenres,
    languages: safeLanguages,
    poster: String(item.poster || 'https://images.unsplash.com/photo-1546776310-eef45dd6d63c?w=800&auto=format&fit=crop&q=80'),
    backdrop: String(item.backdrop || item.poster || 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80'),
    servers: safeServers,
    seasons: safeSeasons,
    cast: Array.isArray(item.cast) ? item.cast.map(String) : ['Acteur Principal'],
    director: String(item.director || 'Réalisateur'),
    sourceSite: String(item.sourceSite || 'french-stream.net'),
    isPublished: item.isPublished !== undefined ? Boolean(item.isPublished) : true,
    publishedAt: item.publishedAt || (item.isPublished !== false ? new Date().toISOString() : undefined),
    featured: item.featured !== undefined ? Boolean(item.featured) : false,
    top10Rank: typeof item.top10Rank === 'number' ? item.top10Rank : undefined,
    isShortDrama: item.isShortDrama !== undefined ? Boolean(item.isShortDrama) : (item.category === 'drama-short'),
    audioTier: item.audioTier,
    audioFormat: item.audioFormat,
    audioTrack: item.audioTrack,
    badge: item.badge,
    episodesCount: item.episodesCount,
    sourceMetadata: item.sourceMetadata
  };
}

export default function App() {
  // App Mode: 'front' (Visiteurs / Streaming) vs 'backoffice' (Gestion & Administration)
  const [appMode, setAppMode] = useState<'front' | 'backoffice'>(() => {
    // Check URL parameters first (?admin=true or ?mode=backoffice)
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('mode') === 'backoffice' || urlParams.get('admin') === 'true') {
      return 'backoffice';
    }
    const savedMode = localStorage.getItem('cinestream_app_mode');
    return (savedMode === 'backoffice' || savedMode === 'front') ? savedMode : 'front';
  });

  // Admin Back-Office Auth State
  const [adminToken, setAdminToken] = useState<string>(() => {
    try { return localStorage.getItem('koda_admin_token') || ''; } catch { return ''; }
  });
  const [isAdminAuthed, setIsAdminAuthed] = useState<boolean>(false);
  const [loginUsername, setLoginUsername] = useState<string>('admin');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Attach Authorization header automatically for Back-Office API calls
  useEffect(() => {
    const origFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : (input instanceof Request ? input.url : String(input));
      const token = localStorage.getItem('koda_admin_token') || '';
      if (token && (urlStr.startsWith('/api/') || urlStr.includes('/api/'))) {
        const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        return origFetch(input, { ...init, headers });
      }
      return origFetch(input, init);
    };
    return () => {
      window.fetch = origFetch;
    };
  }, []);

  useEffect(() => {
    if (!adminToken) {
      setIsAdminAuthed(false);
      return;
    }
    fetch('/api/admin/verify', { headers: { Authorization: `Bearer ${adminToken}` } })
      .then((r) => r.json())
      .then((d) => setIsAdminAuthed(Boolean(d?.authenticated)))
      .catch(() => setIsAdminAuthed(false));
  }, [adminToken]);

  // Catalog State with defensive sanitization
  const [catalog, setCatalog] = useState<MediaItem[]>(() => {
    try {
      const saved = localStorage.getItem('cinestream_catalog');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map(sanitizeMediaItem);
        }
      }
    } catch (e) {
      console.warn('[Koda] Could not read local catalog cache:', e);
    }
    return [];
  });

  // Front-Office Nav Tabs
  const [activeTab, setActiveTab] = useState<string>('home');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [myList, setMyList] = useState<string[]>(() => {
    const saved = localStorage.getItem('cinestream_mylist');
    return saved ? JSON.parse(saved) : ['fs-15138910', 'fs-15132875'];
  });

  // Modal & Player States
  const [selectedMediaForDetail, setSelectedMediaForDetail] = useState<MediaItem | null>(null);
  const [activePlayerMedia, setActivePlayerMedia] = useState<MediaItem | null>(null);
  const [activePlayerEpisode, setActivePlayerEpisode] = useState<Episode | undefined>(undefined);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter sub-tabs for movies / series pages
  const [langFilter, setLangFilter] = useState<string>('all');
  const [animeFilter, setAnimeFilter] = useState<string>('all');

  // Standalone Mobile Player URL Detection (for Mobile Apps / WebViews)
  const [standaloneMediaId, setStandaloneMediaId] = useState<string | null>(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const playParam = urlParams.get('play') || urlParams.get('player') || urlParams.get('id');
    if (playParam) return playParam;

    const path = window.location.pathname;
    const match = path.match(/^\/(?:player|mobile-player|play)\/([^/?#]+)/);
    if (match && match[1]) {
      return decodeURIComponent(match[1]);
    }
    return null;
  });

  useEffect(() => {
    const handleLocationChange = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const playParam = urlParams.get('play') || urlParams.get('player') || urlParams.get('id');
      const path = window.location.pathname;
      const match = path.match(/^\/(?:player|mobile-player|play)\/([^/?#]+)/);
      if (playParam) setStandaloneMediaId(playParam);
      else if (match && match[1]) setStandaloneMediaId(decodeURIComponent(match[1]));
      else setStandaloneMediaId(null);
    };

    window.addEventListener('popstate', handleLocationChange);
    return () => window.removeEventListener('popstate', handleLocationChange);
  }, []);

  // Reference to prevent premature state overwrite and redundant saves on initial mount
  const isInitialSyncDone = useRef(false);
  const lastSyncedCatalogRef = useRef<string>('');

  // Sync mode with localStorage
  useEffect(() => {
    try {
      localStorage.setItem('cinestream_app_mode', appMode);
    } catch (e) {
      console.warn('[Koda] Could not write app mode to localStorage:', e);
    }
  }, [appMode]);

  // Load server catalog on mount and use as source of truth
  useEffect(() => {
    fetch('/api/catalog')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.catalog)) {
          const sanitizedCatalog = data.catalog.map(sanitizeMediaItem);
          const serialized = safeJsonStringify(sanitizedCatalog);
          lastSyncedCatalogRef.current = serialized;
          setCatalog(sanitizedCatalog);
          try {
            localStorage.setItem('cinestream_catalog', serialized);
          } catch (storageErr) {
            console.warn('[Koda] LocalStorage full, relying on server DB:', storageErr);
          }
        }
      })
      .catch((err) => {
        console.warn('Backend catalog sync fallback to local cache:', err);
      })
      .finally(() => {
        isInitialSyncDone.current = true;
      });

    // Real-time SSE listener for automatic sync from server / mobile extractions
    let evtSource: EventSource | null = null;
    try {
      evtSource = new EventSource('/api/mobile/stream');
      
      evtSource.addEventListener('catalog_updated', () => {
        fetch('/api/catalog')
          .then(res => res.json())
          .then(freshData => {
            if (freshData.success && Array.isArray(freshData.catalog)) {
              const freshSanitized = freshData.catalog.map(sanitizeMediaItem);
              const ser = safeJsonStringify(freshSanitized);
              if (ser !== lastSyncedCatalogRef.current) {
                lastSyncedCatalogRef.current = ser;
                setCatalog(freshSanitized);
                try {
                  localStorage.setItem('cinestream_catalog', ser);
                } catch {}
              }
            }
          })
          .catch(() => {});
      });

      evtSource.addEventListener('item_deleted', (evt: any) => {
        try {
          const payload = JSON.parse(evt.data);
          const delId = payload?.deletedId;
          const delAltId = payload?.deletedAltId;
          if (delId) {
            setCatalog(prev => {
              const filtered = prev.filter(m => m.id !== delId && m.id !== delAltId && m.id !== `fs-${delId}` && m.id !== String(delId).replace(/^fs-/, ''));
              try {
                localStorage.setItem('cinestream_catalog', safeJsonStringify(filtered));
              } catch {}
              return filtered;
            });
            setSelectedMediaForDetail(prev => (prev && (prev.id === delId || prev.id === delAltId)) ? null : prev);
            setActivePlayerMedia(prev => (prev && (prev.id === delId || prev.id === delAltId)) ? null : prev);
          }
        } catch (e) {
          console.warn('[Koda] Error parsing item_deleted SSE event:', e);
        }
      });
    } catch (e) {
      console.warn('[Koda] SSE real-time sync not supported or failed:', e);
    }

    return () => {
      if (evtSource) {
        evtSource.close();
      }
    };
  }, []);

  // Save catalog changes to localStorage ONLY (do NOT POST to backend here — that creates a SSE loop).
  // Individual CRUD operations (upsert, delete, import) handle their own server sync directly.
  useEffect(() => {
    if (!isInitialSyncDone.current) return;
    const serialized = safeJsonStringify(catalog);
    if (serialized === lastSyncedCatalogRef.current) return;
    lastSyncedCatalogRef.current = serialized;

    try {
      localStorage.setItem('cinestream_catalog', serialized);
    } catch (storageErr) {
      console.warn('[Koda] LocalStorage quota exceeded, preserving state in memory:', storageErr);
    }
    // NOTE: No automatic POST to /api/catalog here — it triggers broadcastMobileSync('catalog_updated')
    // which causes the SSE listener above to refetch → setCatalog → infinite loop.
  }, [catalog]);

  useEffect(() => {
    try {
      localStorage.setItem('cinestream_mylist', safeJsonStringify(myList));
    } catch (e) {
      console.warn('[Koda] Error saving mylist:', e);
    }
  }, [myList]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleToggleMyList = (id: string) => {
    if (myList.includes(id)) {
      setMyList(prev => prev.filter(item => item !== id));
      showToast('Retiré de votre liste');
    } else {
      setMyList(prev => [...prev, id]);
      showToast('Ajouté à votre liste !');
    }
  };

  const isInMyList = (id: string) => myList.includes(id);

  const handlePlayMedia = (media: MediaItem, episode?: Episode, server?: ServerSource, directFullscreen?: boolean) => {
    if (!media) return;
    const sanitized = sanitizeMediaItem(media);
    const updatedMedia = server
      ? { ...sanitized, servers: [server, ...sanitized.servers.filter(s => s.id !== server.id)] }
      : sanitized;
    const effectiveEpisode = episode || (updatedMedia.seasons?.[0]?.episodes?.[0]);
    setActivePlayerEpisode(effectiveEpisode);

    if (directFullscreen || appMode === 'backoffice') {
      setSelectedMediaForDetail(null);
      setActivePlayerMedia(updatedMedia);
    } else {
      setActivePlayerMedia(null);
      setSelectedMediaForDetail(updatedMedia);
    }
  };

  // =========================================================================
  // FRONT-OFFICE STRICT FILTER:
  // Only media items explicitly PUBLISHED (isPublished !== false) are displayed!
  // =========================================================================
  const publishedCatalog = useMemo(() => {
    return catalog.filter(m => m.isPublished !== false);
  }, [catalog]);

  // Derived collections for Front-Office
  const featuredMedia = useMemo(() => {
    const featured = publishedCatalog.filter(m => m.featured || m.top10Rank !== undefined);
    return featured.length > 0 ? featured.slice(0, 4) : publishedCatalog.slice(0, 4);
  }, [publishedCatalog]);

  const top10Media = useMemo(() => {
    return [...publishedCatalog]
      .sort((a, b) => (a.top10Rank || 99) - (b.top10Rank || 99))
      .slice(0, 10);
  }, [publishedCatalog]);

  const frenchStreamImports = useMemo(() => {
    return publishedCatalog.filter(m => m.sourceSite === 'french-stream.net' || m.sourceSite === 'mass_grabbed');
  }, [publishedCatalog]);

  const moviesList = useMemo(() => {
    return publishedCatalog.filter(m => m.type === 'movie');
  }, [publishedCatalog]);

  const seriesList = useMemo(() => {
    return publishedCatalog.filter(m => m.type === 'series');
  }, [publishedCatalog]);

  const scifiMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'sci-fi'));
  }, [publishedCatalog]);

  const actionMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'action'));
  }, [publishedCatalog]);

  const horrorMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'horreur'));
  }, [publishedCatalog]);

  const animationMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'animation'));
  }, [publishedCatalog]);

  const animesList = useMemo(() => {
    return publishedCatalog.filter(
      m => m.category === 'anime' ||
           m.sourceSite?.includes('french-manga') ||
           m.genres.some(g => g.toLowerCase().includes('anime') || g.toLowerCase().includes('manga') || g.toLowerCase().includes('shonen') || g.toLowerCase().includes('seinen'))
    );
  }, [publishedCatalog]);

  const shonenAnimes = useMemo(() => {
    return animesList.filter(m => m.genres.some(g => g.toLowerCase().includes('shonen') || g.toLowerCase().includes('action') || g.toLowerCase().includes('combat')));
  }, [animesList]);

  const isekaiAnimes = useMemo(() => {
    return animesList.filter(m => m.genres.some(g => g.toLowerCase().includes('isekai') || g.toLowerCase().includes('fantasy') || g.toLowerCase().includes('magie')));
  }, [animesList]);

  const seinenAnimes = useMemo(() => {
    return animesList.filter(m => m.genres.some(g => g.toLowerCase().includes('seinen') || g.toLowerCase().includes('dark') || g.toLowerCase().includes('thriller')));
  }, [animesList]);

  const thrillerMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'thriller'));
  }, [publishedCatalog]);

  const comedyMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'comedie'));
  }, [publishedCatalog]);

  const dramaMedia = useMemo(() => {
    return publishedCatalog.filter(m => matchesCategory(m, 'drame'));
  }, [publishedCatalog]);

  const myListItems = useMemo(() => {
    return publishedCatalog.filter(m => myList.includes(m.id));
  }, [publishedCatalog, myList]);

  const getSimilarItems = (item: MediaItem) => {
    const itemGenres = item.genres || [];
    const withMatchingGenre = publishedCatalog.filter(
      m => m.id !== item.id && (m.genres || []).some(g => itemGenres.includes(g))
    );
    if (withMatchingGenre.length >= 4) {
      return withMatchingGenre.slice(0, 8);
    }
    // Fallback to same media type or top rated
    const fallbacks = publishedCatalog.filter(
      m => m.id !== item.id && !withMatchingGenre.some(w => w.id === m.id)
    );
    return [...withMatchingGenre, ...fallbacks].slice(0, 8);
  };

  // =========================================================================
  // STANDALONE ULTRA-RESPONSIVE MOBILE PLAYER (For Mobile Apps & WebViews)
  // =========================================================================
  if (standaloneMediaId) {
    return (
      <StandaloneMobilePlayer
        mediaId={standaloneMediaId}
        catalog={catalog}
        onExit={() => {
          setStandaloneMediaId(null);
          const url = new URL(window.location.href);
          url.searchParams.delete('play');
          url.searchParams.delete('player');
          url.searchParams.delete('id');
          url.searchParams.delete('mobile');
          if (url.pathname.startsWith('/player/') || url.pathname.startsWith('/mobile-player/') || url.pathname.startsWith('/play/')) {
            window.history.pushState({}, '', '/');
          } else {
            window.history.pushState({}, '', url.toString());
          }
        }}
      />
    );
  }

  // =========================================================================
  // BACK-OFFICE VIEW
  // =========================================================================
  if (appMode === 'backoffice') {
    if (!isAdminAuthed) {
      return (
        <div className="min-h-screen bg-[#08090d] text-zinc-100 flex items-center justify-center p-4 font-sans">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIsLoggingIn(true);
              setLoginError('');
              try {
                const res = await fetch('/api/admin/login', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ username: loginUsername, password: loginPassword }),
                });
                const data = await res.json();
                if (data.success && data.token) {
                  localStorage.setItem('koda_admin_token', data.token);
                  setAdminToken(data.token);
                  setIsAdminAuthed(true);
                } else {
                  setLoginError(data.error || 'Identifiants invalides');
                }
              } catch {
                setLoginError('Impossible de joindre le serveur');
              } finally {
                setIsLoggingIn(false);
              }
            }}
            className="w-full max-w-sm bg-[#12141d] border border-zinc-800 rounded-3xl p-7 shadow-2xl space-y-5"
          >
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center shadow-lg">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-xl font-black tracking-wide text-white">KODA BACK-OFFICE</h1>
              <p className="text-xs text-zinc-400">Connexion administrateur requise</p>
            </div>

            {loginError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-300 text-center">
                {loginError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Nom d'utilisateur</label>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  required
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Mot de passe</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  className="w-full bg-black/60 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:brightness-110 text-white font-black text-sm shadow-lg cursor-pointer disabled:opacity-50"
            >
              {isLoggingIn ? 'Connexion...' : 'Se connecter'}
            </button>
          </form>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#08090d] text-zinc-100 flex flex-col font-sans selection:bg-red-600 selection:text-white">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-20 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 text-white text-xs font-semibold shadow-2xl border border-red-400/30 animate-bounce">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>{toastMessage}</span>
          </div>
        )}

        <BackOffice
          catalog={catalog}
          onUpdateCatalog={(newCatalog) => setCatalog(newCatalog)}
          onSwitchToFrontOffice={() => setAppMode('front')}
          onTestPlayer={(item) => handlePlayMedia(item)}
          showToast={showToast}
        />

        {/* Custom Player Modal (when previewing from Back-Office) */}
        {activePlayerMedia && (
          <CustomPlayer
            media={activePlayerMedia}
            initialEpisode={activePlayerEpisode}
            onClose={() => {
              setActivePlayerMedia(null);
              setActivePlayerEpisode(undefined);
            }}
            onNextEpisode={() => {
              if (activePlayerMedia.seasons && activePlayerMedia.seasons.length > 0) {
                const currentEp = activePlayerEpisode || activePlayerMedia.seasons[0]?.episodes?.[0];
                if (!currentEp) return;

                for (let sIdx = 0; sIdx < activePlayerMedia.seasons.length; sIdx++) {
                  const season = activePlayerMedia.seasons[sIdx];
                  const epIdx = season.episodes.findIndex(
                    ep => ep.id === currentEp.id || ep.episodeNumber === currentEp.episodeNumber
                  );
                  if (epIdx !== -1) {
                    if (epIdx + 1 < season.episodes.length) {
                      const nextEp = season.episodes[epIdx + 1];
                      setActivePlayerEpisode(nextEp);
                      showToast(`Lecture de l'épisode ${nextEp.episodeNumber} : ${nextEp.title}`);
                      return;
                    } else if (sIdx + 1 < activePlayerMedia.seasons.length) {
                      const nextSeason = activePlayerMedia.seasons[sIdx + 1];
                      if (nextSeason.episodes.length > 0) {
                        const nextEp = nextSeason.episodes[0];
                        setActivePlayerEpisode(nextEp);
                        showToast(`Saison ${nextSeason.seasonNumber} - Épisode ${nextEp.episodeNumber} : ${nextEp.title}`);
                        return;
                      }
                    }
                  }
                }
                showToast('Dernier épisode de la série');
              }
            }}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // FRONT-OFFICE VIEW (Visiteurs / Diffusion)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#0b0c10] text-zinc-100 flex flex-col font-sans selection:bg-red-600 selection:text-white">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 text-white text-xs font-semibold shadow-2xl border border-red-400/30 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Front-Office Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenBackOffice={() => setAppMode('backoffice')}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        catalog={publishedCatalog}
        onSelectMedia={(item) => setSelectedMediaForDetail(item)}
        myListCount={myListItems.length}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {/* If no media published at all */}
        {publishedCatalog.length === 0 ? (
          <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600 mb-4">
              <Film className="w-8 h-8" />
            </div>
            <h2 className="font-bebas text-3xl text-white tracking-wider mb-2">
              AUCUNE VIDÉO PUBLIÉE SUR LE SITE POUR L'INSTANT
            </h2>
            <p className="text-zinc-400 text-xs sm:text-sm max-w-md mb-6">
              Les administrateurs peuvent ajouter, scraper et publier des films ou des séries directement depuis le Back-Office.
            </p>
            <button
              onClick={() => setAppMode('backoffice')}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm shadow-xl flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Ouvrir le Back-Office pour publier</span>
            </button>
          </div>
        ) : (
          <>
            {/* VIEW 1: HOME PAGE */}
            {activeTab === 'home' && (
              <div className="space-y-4 sm:space-y-6">
                {/* Dynamic Hero Banner */}
                {featuredMedia.length > 0 && (
                  <HeroBanner
                    featuredItems={featuredMedia}
                    onPlay={(item) => handlePlayMedia(item)}
                    onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                    onToggleMyList={handleToggleMyList}
                    isInMyList={isInMyList}
                  />
                )}

                {/* Carousels container */}
                <div className="-mt-16 sm:-mt-24 relative z-20 space-y-6 pb-12">
                  {/* Top 10 Stylized Carousel */}
                  {top10Media.length > 0 && (
                    <MediaCarousel
                      title="Top 10 des films et séries en France aujourd'hui"
                      items={top10Media}
                      isTop10={true}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* French-Stream & Mass Grabber Imports */}
                  {frenchStreamImports.length > 0 && (
                    <MediaCarousel
                      title="Vidéos publiées récemment (VF & VOSTFR)"
                      items={frenchStreamImports}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Séries Complètes & Saisons */}
                  {seriesList.length > 0 && (
                    <MediaCarousel
                      title="Séries à dévorer : Saisons & Épisodes complets"
                      items={seriesList}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Films Populaires */}
                  {moviesList.length > 0 && (
                    <MediaCarousel
                      title="Films à l'affiche en Haute Définition"
                      items={moviesList}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Horreur & Épouvante (Terreur, Monstres, Slashers) */}
                  {horrorMedia.length > 0 && (
                    <MediaCarousel
                      title="Horreur & Épouvante : Frissons & Terreur Garantis"
                      items={horrorMedia}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Science-Fiction & Fantastique */}
                  {scifiMedia.length > 0 && (
                    <MediaCarousel
                      title="Science-Fiction & Mondes Fantastiques"
                      items={scifiMedia}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Action & Aventure */}
                  {actionMedia.length > 0 && (
                    <MediaCarousel
                      title="Action, Suspense & Blockbusters"
                      items={actionMedia}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Animation & Animes Japonais */}
                  {animationMedia.length > 0 && (
                    <MediaCarousel
                      title="Animation Japonaise & Mangas Populaires"
                      items={animationMedia}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Thriller & Suspense */}
                  {thrillerMedia.length > 0 && (
                    <MediaCarousel
                      title="Thrillers & Enquêtes Policières Sous Haute Tension"
                      items={thrillerMedia}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}

                  {/* Comédies & Détente */}
                  {comedyMedia.length > 0 && (
                    <MediaCarousel
                      title="Comédies & Humour"
                      items={comedyMedia}
                      onPlay={(item) => handlePlayMedia(item)}
                      onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                      onToggleMyList={handleToggleMyList}
                      isInMyList={isInMyList}
                    />
                  )}
                </div>
              </div>
            )}

            {/* VIEW 2: FILMS PAGE */}
            {activeTab === 'movies' && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                  <div>
                    <h1 className="font-bebas text-3xl sm:text-5xl text-white tracking-wider flex items-center gap-2">
                      <Film className="w-8 h-8 text-red-500" />
                      CATALOGUE DE FILMS EN STREAMING
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      {moviesList.length} films publiés en ligne en VF et VOSTFR
                    </p>
                  </div>

                  {/* Filter pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setLangFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        langFilter === 'all' ? 'bg-red-600 text-white' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      Toutes les langues
                    </button>
                    <button
                      onClick={() => setLangFilter('VF')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        langFilter === 'VF' ? 'bg-red-600 text-white' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      VF (Français)
                    </button>
                    <button
                      onClick={() => setLangFilter('VOSTFR')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        langFilter === 'VOSTFR' ? 'bg-red-600 text-white' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      VOSTFR
                    </button>
                  </div>
                </div>

                {/* Movies Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {moviesList
                    .filter(m => langFilter === 'all' || m.languages.includes(langFilter as any))
                    .map((movie) => {
                      const inList = isInMyList(movie.id);
                      return (
                        <div
                          key={movie.id}
                          onClick={() => setSelectedMediaForDetail(movie)}
                          className="group relative aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 hover:border-red-500/50 transition-all duration-300 cursor-pointer shadow-lg hover:scale-105"
                        >
                          <img
                            src={movie.poster}
                            alt={movie.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-2 right-2 flex flex-col gap-1 items-end z-10">
                            <span className="px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-amber-300 border border-amber-400/20">
                              {movie.languages.join(' • ')}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-white">
                              {movie.quality}
                            </span>
                          </div>
                          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                            <div className="font-bold text-sm text-white line-clamp-1">{movie.title}</div>
                            <div className="text-[11px] text-zinc-300 mt-0.5 flex items-center gap-1.5">
                              <span>{movie.year}</span>
                              <span>•</span>
                              <span className="text-emerald-400">{movie.matchRate}% match</span>
                            </div>
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePlayMedia(movie);
                                }}
                                className="flex items-center gap-1 px-3 py-1 rounded bg-white text-black text-xs font-bold"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                Lire
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleMyList(movie.id);
                                }}
                                className="p-1 rounded-full bg-zinc-800 text-white border border-white/20"
                              >
                                {inList ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Plus className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* VIEW 3: SERIES PAGE */}
            {activeTab === 'series' && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-6">
                <div className="border-b border-zinc-800 pb-4">
                  <h1 className="font-bebas text-3xl sm:text-5xl text-white tracking-wider flex items-center gap-2">
                    <Tv className="w-8 h-8 text-sky-400" />
                    SÉRIES & SAISONS COMPLÈTES
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-400">
                    {seriesList.length} séries disponibles en streaming VF et VOSTFR
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {seriesList.map((series) => (
                    <div
                      key={series.id}
                      onClick={() => setSelectedMediaForDetail(series)}
                      className="bg-[#12141e] border border-white/5 hover:border-sky-500/40 rounded-2xl overflow-hidden shadow-xl group cursor-pointer transition-all hover:scale-[1.02]"
                    >
                      <div className="relative h-48 w-full overflow-hidden">
                        <img
                          src={series.backdrop}
                          alt={series.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#12141e] via-[#12141e]/30 to-transparent" />
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-black/80 text-xs font-bold text-amber-300">
                          {series.duration}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <h2 className="font-bebas text-2xl tracking-wide text-white">
                            {series.title}
                          </h2>
                          <span className="text-xs text-emerald-400 font-bold">
                            {series.rating}/10
                          </span>
                        </div>

                        <p className="text-xs text-zinc-300 line-clamp-2">
                          {series.synopsis}
                        </p>

                        <div className="pt-2 flex items-center justify-between border-t border-zinc-800 text-xs">
                          <span className="text-zinc-400">
                            {series.seasons?.length || 1} Saisons • {series.languages.join('/')}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePlayMedia(series);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            Voir les épisodes
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* VIEW 4: ANIMES & MANGAS PAGE */}
            {activeTab === 'animes' && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                  <div>
                    <h1 className="font-bebas text-3xl sm:text-5xl text-white tracking-wider flex items-center gap-2">
                      <span className="text-3xl sm:text-4xl">⛩️</span>
                      ANIMÉS & MANGAS JAPONAIS
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      {animesList.length} animés et mangas en streaming HD (Source French-Manga VF & VOSTFR)
                    </p>
                  </div>

                  {/* Filter pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'all', label: 'Tous les Animés' },
                      { id: 'shonen', label: '⛩️ Shōnen' },
                      { id: 'isekai', label: '🌀 Isekai' },
                      { id: 'seinen', label: '⚔️ Seinen' },
                      { id: 'action', label: '💥 Action' },
                      { id: 'VF', label: 'VF' },
                      { id: 'VOSTFR', label: 'VOSTFR' },
                    ].map(f => (
                      <button
                        key={f.id}
                        onClick={() => setAnimeFilter(f.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          animeFilter === f.id
                            ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg shadow-orange-600/30'
                            : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Anime Carousels if viewing all */}
                {animeFilter === 'all' && (
                  <div className="space-y-6">
                    {shonenAnimes.length > 0 && (
                      <MediaCarousel
                        title="⛩️ Shōnen & Combats Épiques"
                        items={shonenAnimes}
                        onPlay={(item) => handlePlayMedia(item)}
                        onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                        onToggleMyList={handleToggleMyList}
                        isInMyList={isInMyList}
                      />
                    )}

                    {isekaiAnimes.length > 0 && (
                      <MediaCarousel
                        title="🌀 Isekai & Mondes Parallèles"
                        items={isekaiAnimes}
                        onPlay={(item) => handlePlayMedia(item)}
                        onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                        onToggleMyList={handleToggleMyList}
                        isInMyList={isInMyList}
                      />
                    )}

                    {seinenAnimes.length > 0 && (
                      <MediaCarousel
                        title="⚔️ Seinen & Mondes Sombres"
                        items={seinenAnimes}
                        onPlay={(item) => handlePlayMedia(item)}
                        onOpenDetail={(item) => setSelectedMediaForDetail(item)}
                        onToggleMyList={handleToggleMyList}
                        isInMyList={isInMyList}
                      />
                    )}
                  </div>
                )}

                {/* Filtered Anime Grid */}
                <div className="space-y-3">
                  <h3 className="font-bebas text-2xl text-white tracking-wide flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-orange-400" />
                    <span>Tous les animés disponibles ({
                      animesList.filter(m => {
                        if (animeFilter === 'all') return true;
                        if (animeFilter === 'VF') return m.languages.includes('VF');
                        if (animeFilter === 'VOSTFR') return m.languages.includes('VOSTFR');
                        return m.genres.some(g => g.toLowerCase().includes(animeFilter.toLowerCase()));
                      }).length
                    })</span>
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {animesList
                      .filter(m => {
                        if (animeFilter === 'all') return true;
                        if (animeFilter === 'VF') return m.languages.includes('VF');
                        if (animeFilter === 'VOSTFR') return m.languages.includes('VOSTFR');
                        return m.genres.some(g => g.toLowerCase().includes(animeFilter.toLowerCase()));
                      })
                      .map((anime) => {
                        const inList = isInMyList(anime.id);
                        return (
                          <div
                            key={anime.id}
                            onClick={() => setSelectedMediaForDetail(anime)}
                            className="group relative aspect-[2/3] rounded-2xl overflow-hidden bg-zinc-900 border border-white/5 hover:border-orange-500/50 transition-all duration-300 cursor-pointer shadow-lg hover:scale-105"
                          >
                            <img
                              src={anime.poster}
                              alt={anime.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-2 right-2 flex flex-col gap-1 items-end z-10">
                              <span className="px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-orange-300 border border-orange-400/20">
                                {anime.languages.join(' • ')}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-bold text-white">
                                {anime.quality || '1080p FHD'}
                              </span>
                            </div>
                            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                              <div className="font-bold text-sm text-white line-clamp-1">{anime.title}</div>
                              <div className="text-[11px] text-zinc-300 mt-0.5 flex items-center gap-1.5">
                                <span>{anime.year}</span>
                                <span>•</span>
                                <span className="text-orange-400">{anime.matchRate || 99}% match</span>
                              </div>
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handlePlayMedia(anime);
                                  }}
                                  className="flex items-center gap-1 px-3 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  Lire
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleMyList(anime.id);
                                  }}
                                  className="p-1 rounded-full bg-zinc-800 text-white border border-white/20"
                                >
                                  {inList ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Plus className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 5: MY LIST */}
            {activeTab === 'mylist' && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-16 space-y-6">
                <div className="border-b border-zinc-800 pb-4 flex items-center justify-between">
                  <div>
                    <h1 className="font-bebas text-3xl sm:text-5xl text-white tracking-wider flex items-center gap-2">
                      <Heart className="w-8 h-8 text-rose-500 fill-current" />
                      MA LISTE DE LECTURE
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      {myListItems.length} titres enregistrés dans vos favoris
                    </p>
                  </div>

                  {myListItems.length > 0 && (
                    <button
                      onClick={() => setMyList([])}
                      className="text-xs text-zinc-400 hover:text-red-400 underline cursor-pointer"
                    >
                      Vider ma liste
                    </button>
                  )}
                </div>

                {myListItems.length === 0 ? (
                  <div className="text-center py-20 space-y-4">
                    <Heart className="w-12 h-12 text-zinc-600 mx-auto" />
                    <h3 className="text-lg font-bold text-white">Votre liste est vide</h3>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                      Explorez les vidéos publiées et cliquez sur "+" pour créer votre sélection personnalisée.
                    </p>
                    <button
                      onClick={() => setActiveTab('home')}
                      className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition-colors"
                    >
                      Découvrir les titres
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {myListItems.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedMediaForDetail(item)}
                        className="group relative aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/5 hover:border-red-500/50 transition-all duration-300 cursor-pointer shadow-lg hover:scale-105"
                      >
                        <img
                          src={item.poster}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent flex flex-col justify-end p-3">
                          <div className="font-bold text-sm text-white line-clamp-1">{item.title}</div>
                          <div className="text-[11px] text-zinc-300 mt-0.5 flex items-center justify-between">
                            <span>{item.year}</span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleMyList(item.id);
                              }}
                              className="text-rose-400 hover:text-rose-300 text-xs font-semibold"
                            >
                              Retirer
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Floating Back-Office Toggle for Admin Quick Access */}
      <div className="fixed bottom-5 right-5 z-40">
        <button
          onClick={() => setAppMode('backoffice')}
          className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#12141d]/90 hover:bg-zinc-800 text-zinc-300 hover:text-white text-xs font-semibold border border-zinc-700/80 shadow-2xl backdrop-blur-md transition-all hover:scale-105 active:scale-95 cursor-pointer"
          title="Accéder au Back-Office pour administrer les publications"
        >
          <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
          <ShieldCheck className="w-4 h-4 text-red-500" />
          <span>Accès Back-Office</span>
        </button>
      </div>

      {/* Footer */}
      <Footer onOpenBackOffice={() => setAppMode('backoffice')} />

      {/* Detail Modal */}
      {selectedMediaForDetail && (
        <MediaDetailModal
          media={selectedMediaForDetail}
          initialEpisode={activePlayerEpisode}
          onClose={() => {
            setSelectedMediaForDetail(null);
            setActivePlayerEpisode(undefined);
          }}
          onPlay={handlePlayMedia}
          onToggleMyList={handleToggleMyList}
          isInMyList={isInMyList}
          onSelectSimilar={(sim) => {
            setSelectedMediaForDetail(sim);
            setActivePlayerEpisode(undefined);
          }}
          similarItems={getSimilarItems(selectedMediaForDetail)}
        />
      )}

      {/* Custom Player (Mon Propre Lecteur - Standalone Fullscreen) */}
      {activePlayerMedia && !selectedMediaForDetail && (
        <CustomPlayer
          media={activePlayerMedia}
          initialEpisode={activePlayerEpisode}
          onClose={() => {
            setActivePlayerMedia(null);
            setActivePlayerEpisode(undefined);
          }}
          onNextEpisode={() => {
            if (activePlayerMedia.seasons && activePlayerMedia.seasons.length > 0) {
              const currentEp = activePlayerEpisode || activePlayerMedia.seasons[0]?.episodes?.[0];
              if (!currentEp) return;

              for (let sIdx = 0; sIdx < activePlayerMedia.seasons.length; sIdx++) {
                const season = activePlayerMedia.seasons[sIdx];
                const epIdx = season.episodes.findIndex(
                  ep => ep.id === currentEp.id || ep.episodeNumber === currentEp.episodeNumber
                );
                if (epIdx !== -1) {
                  if (epIdx + 1 < season.episodes.length) {
                    const nextEp = season.episodes[epIdx + 1];
                    setActivePlayerEpisode(nextEp);
                    showToast(`Lecture de l'épisode ${nextEp.episodeNumber} : ${nextEp.title}`);
                    return;
                  } else if (sIdx + 1 < activePlayerMedia.seasons.length) {
                    const nextSeason = activePlayerMedia.seasons[sIdx + 1];
                    if (nextSeason.episodes.length > 0) {
                      const nextEp = nextSeason.episodes[0];
                      setActivePlayerEpisode(nextEp);
                      showToast(`Saison ${nextSeason.seasonNumber} - Épisode ${nextEp.episodeNumber} : ${nextEp.title}`);
                      return;
                    }
                  }
                }
              }
              showToast('Dernier épisode de la série');
            }
          }}
        />
      )}
    </div>
  );
}
