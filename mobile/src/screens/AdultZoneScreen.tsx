import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Settings,
  Heart,
  History,
  Search,
  X,
  Lock,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
import {
  AdultCategoryItem,
  AdultVideoItem,
  fetchAdultCategories,
  fetchAdultVideos,
  changeAdultPin,
  getAdultEmbedUrl,
  resolveAdultThumbUrl,
  getBaseApiUrl,
  recordAdultWatchedId,
  hasExceededAdultFreeQuota,
} from '../services/api';
import { prefetchAdultStream } from '../services/nativeStreamExtractor';
import { MediaItem } from '../types';
import { ProgressiveImage } from '../components/ProgressiveImage';
import { AdultPreviewCard, useAdultGrazePreview } from '../components/AdultPreviewCard';
import { ExoClickAdultBanner } from '../components/ExoClickAdultBanner';
import { AdConfig } from '../types';

export function getAdultEmbedFrameUrl(v: AdultVideoItem): string {
  return getAdultEmbedUrl(v);
}

export function adultVideoToMediaItem(video: AdultVideoItem): MediaItem {
  const iframeUrl = getAdultEmbedFrameUrl(video);
  const thumb = resolveAdultThumbUrl(video.thumbnail);
  const isPh =
    video.source === 'pornhub' ||
    video.id.startsWith('ph-') ||
    /pornhub\.com/i.test(video.sourceUrl || video.embedUrl || '');
  return {
    id: video.id,
    title: video.title,
    originalTitle: video.title,
    type: 'movie',
    category: 'adult',
    year: 2026,
    quality: video.quality || 'HD',
    rating: 9.0,
    matchRate: 98,
    duration: video.duration || 'HD',
    ageLimit: '18+',
    synopsis: `${video.categoryLabel} • Lecture directe`,
    genres: [video.categoryLabel, 'AdultZone'],
    poster: thumb,
    backdrop: thumb,
    directVideoUrl: iframeUrl,
    servers: [
      {
        id: isPh ? `${video.id}-ph` : `${video.id}-xv`,
        name: `Serveur 1 [18+ ${video.quality || 'HD'}]`,
        host: isPh ? 'pornhub' : 'xvideos',
        quality: (video.quality as any) || '1080p FHD',
        embedUrl: iframeUrl,
        status: 'online',
      },
    ],
  };
}

interface AdultZoneScreenProps {
  pinKey: string;
  isVip?: boolean;
  adConfig?: AdConfig;
  adultProConfig?: {
    proOnly: boolean;
    freeVideoLimit: number;
    proTitle?: string;
    proMessage?: string;
  };
  onExit: () => void;
  onLockImmediately: () => void;
  onPlayVideo: (video: AdultVideoItem, relatedVideos?: AdultVideoItem[]) => void;
  onOpenVip?: () => void;
}

const ADULT_FAV_KEY = 'koda_adult_favorites_v1';
const ADULT_HIST_KEY = 'koda_adult_history_v1';
const ADULT_CATS_CACHE_KEY = 'koda_adult_cats_cache_v1';

export const AdultZoneScreen: React.FC<AdultZoneScreenProps> = ({
  pinKey,
  isVip = false,
  adConfig,
  adultProConfig,
  onExit,
  onLockImmediately,
  onPlayVideo,
  onOpenVip,
}) => {
  const [showProUpgradeModal, setShowProUpgradeModal] = useState<boolean>(false);
  const [categories, setCategories] = useState<AdultCategoryItem[]>(() => {
    try {
      const cached = localStorage.getItem(ADULT_CATS_CACHE_KEY);
      const parsed = cached ? JSON.parse(cached) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [loadingCats, setLoadingCats] = useState<boolean>(() => {
    try {
      const cached = localStorage.getItem(ADULT_CATS_CACHE_KEY);
      const parsed = cached ? JSON.parse(cached) : [];
      return !Array.isArray(parsed) || parsed.length === 0;
    } catch {
      return true;
    }
  });
  const [selectedCategory, setSelectedCategory] = useState<AdultCategoryItem | null>(null);

  const [viewMode, setViewMode] = useState<'categories' | 'videos' | 'favorites' | 'history'>('categories');
  const categoriesScrollYRef = useRef<number>(0);
  const [videos, setVideos] = useState<AdultVideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [hasNextPage, setHasNextPage] = useState<boolean>(false);

  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [oldPin, setOldPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);

  const [adultFavorites, setAdultFavorites] = useState<AdultVideoItem[]>(() => {
    try {
      const saved = localStorage.getItem(ADULT_FAV_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [adultHistory, setAdultHistory] = useState<AdultVideoItem[]>(() => {
    try {
      const saved = localStorage.getItem(ADULT_HIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const loadCategoriesWithRetry = async (showSpinner = false) => {
    if (showSpinner) setLoadingCats(true);
    try {
      let cats = await fetchAdultCategories();
      if (!cats || cats.length === 0) {
        await new Promise((r) => setTimeout(r, 1200));
        cats = await fetchAdultCategories();
      }
      if (cats && cats.length > 0) {
        setCategories(cats);
        try {
          localStorage.setItem(ADULT_CATS_CACHE_KEY, JSON.stringify(cats));
        } catch {}
      }
    } finally {
      setLoadingCats(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let cats = await fetchAdultCategories();
        if ((!cats || cats.length === 0) && !cancelled) {
          await new Promise((r) => setTimeout(r, 1200));
          cats = await fetchAdultCategories();
        }
        if (!cancelled && cats && cats.length > 0) {
          setCategories(cats);
          try {
            localStorage.setItem(ADULT_CATS_CACHE_KEY, JSON.stringify(cats));
          } catch {}
        }
      } finally {
        if (!cancelled) setLoadingCats(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadCategoryOrSearchVideos = async (cat: AdultCategoryItem | null, q: string, pageNum: number, append = false) => {
    setLoadingVideos(true);
    try {
      const resp = await fetchAdultVideos({
        category: cat?.slug || 'all',
        q,
        page: pageNum,
        limit: 30,
      });
      setVideos((prev) => (append ? [...prev, ...resp.videos] : resp.videos));
      setPage(resp.page);
      setHasNextPage(resp.hasNextPage);
      if (!append) {
        resp.videos.slice(0, 3).forEach((vid) => prefetchAdultStream(getAdultEmbedFrameUrl(vid)));
      }
    } finally {
      setLoadingVideos(false);
    }
  };

  const scrollAppTo = (y: number) => {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = y;
    window.scrollTo(0, y);
    document.documentElement.scrollTop = y;
    document.body.scrollTop = y;
  };

  const getAppScrollY = () => {
    const mainEl = document.querySelector('main');
    return (mainEl?.scrollTop || 0) || window.scrollY || document.documentElement.scrollTop || 0;
  };

  const handleSelectCategory = (cat: AdultCategoryItem) => {
    clearPreview();
    categoriesScrollYRef.current = getAppScrollY();
    setSelectedCategory(cat);
    setViewMode('videos');
    loadCategoryOrSearchVideos(cat, '', 1, false);
    scrollAppTo(0);
    requestAnimationFrame(() => scrollAppTo(0));
  };

  const handleBack = () => {
    clearPreview();
    if (viewMode !== 'categories') {
      setSelectedCategory(null);
      setSearchOpen(false);
      setSearchQuery('');
      setViewMode('categories');
      const savedY = categoriesScrollYRef.current || 0;
      requestAnimationFrame(() => scrollAppTo(savedY));
      setTimeout(() => scrollAppTo(savedY), 80);
      return;
    }
    onExit();
  };

  const isAdultFav = (id: string) => adultFavorites.some((f) => f.id === id);

  const toggleAdultFav = (e: React.MouseEvent, video: AdultVideoItem) => {
    e.stopPropagation();
    setAdultFavorites((prev) => {
      const next = prev.some((f) => f.id === video.id)
        ? prev.filter((f) => f.id !== video.id)
        : [video, ...prev];
      try {
        localStorage.setItem(ADULT_FAV_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleLaunchVideo = (video: AdultVideoItem) => {
    clearPreview();
    recordAdultWatchedId(video.id);

    setAdultHistory((prev) => {
      const next = [video, ...prev.filter((h) => h.id !== video.id)].slice(0, 60);
      try {
        localStorage.setItem(ADULT_HIST_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    const sourceList = displayedVideos.length > 1 ? displayedVideos : videos;
    const relatedVideos = sourceList.filter((x) => x.id !== video.id).slice(0, 18);
    onPlayVideo(video, relatedVideos);
  };

  const handlePinChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!/^\d{4,12}$/.test(newPin)) {
      setPinMsg('Nouveau PIN : au moins 4 chiffres.');
      return;
    }
    const resp = await changeAdultPin(pinKey, oldPin, newPin);
    if (resp.success) {
      setPinMsg('✅ Code PIN mis à jour.');
      setOldPin('');
      setNewPin('');
      setTimeout(() => {
        setShowSettingsModal(false);
        setPinMsg(null);
      }, 1200);
    } else {
      setPinMsg(resp.error || 'Ancien PIN incorrect.');
    }
  };

  const displayedVideos =
    viewMode === 'favorites'
      ? adultFavorites
      : viewMode === 'history'
        ? adultHistory
        : videos;

  const {
    activePreviewId,
    activePreviewData,
    previewPlayingId,
    registerCardRef,
    activateCard,
    deactivateCard,
    clearPreview,
    handleGridTouchMove,
    handlePreviewPlaying,
    handlePreviewError,
  } = useAdultGrazePreview(displayedVideos, viewMode !== 'categories');

  return (
    <div className="w-full min-h-screen bg-black text-white pb-16 max-w-md mx-auto select-none">
      {/* Top Bar matching Captures 4 & 5 */}
      <header className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center justify-between px-3.5 py-3 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              className="p-1.5 rounded-full hover:bg-white/10 text-white active:scale-95 transition-transform cursor-pointer"
              aria-label="Retour"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-[19px] font-bold text-white tracking-tight truncate">
              {viewMode === 'favorites'
                ? 'Favoris AdultZone'
                : viewMode === 'history'
                  ? 'Historique AdultZone'
                  : selectedCategory
                    ? selectedCategory.label
                    : 'AdultZone'}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="p-1 text-white/90 hover:text-white cursor-pointer"
              title="Paramètres PIN / Verrouiller"
            >
              <Settings className="w-[19px] h-[19px]" />
            </button>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'favorites' ? 'categories' : 'favorites'))}
              className={`p-1 cursor-pointer ${viewMode === 'favorites' ? 'text-rose-400' : 'text-white/90 hover:text-white'}`}
              title="Favoris AdultZone"
            >
              <Heart className={`w-[19px] h-[19px] ${viewMode === 'favorites' ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'history' ? 'categories' : 'history'))}
              className={`p-1 cursor-pointer ${viewMode === 'history' ? 'text-emerald-400' : 'text-white/90 hover:text-white'}`}
              title="Historique AdultZone"
            >
              <History className="w-[19px] h-[19px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (!next) setSearchQuery('');
                  return next;
                });
              }}
              className="p-1 text-white/90 hover:text-white cursor-pointer"
              title="Rechercher"
            >
              {searchOpen ? <X className="w-[19px] h-[19px]" /> : <Search className="w-[19px] h-[19px]" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setViewMode('videos');
              loadCategoryOrSearchVideos(selectedCategory, searchQuery, 1, false);
            }}
            className="px-3.5 pb-2.5 flex gap-2"
          >
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher dans AdultZone..."
              className="flex-1 bg-[#1b1b20] border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-white/40"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-white text-black text-xs font-black cursor-pointer"
            >
              OK
            </button>
          </form>
        )}
      </header>

      {/* Free-Mode VIP Banner at top of AdultZone (separated from HilltopAds banners inside grids) */}
      {!isVip && adConfig?.enabled && (
        <div className="mx-2.5 mt-2.5 rounded-xl bg-gradient-to-r from-[#161b29] via-[#121622] to-[#1a1524] border border-amber-500/25 px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-lg">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black uppercase">
                Pub
              </span>
              <p className="text-[11px] font-extrabold text-white truncate">
                {(adConfig.bottomOverlay?.text || adConfig.pauseBanner?.title || 'Accès gratuit financé par la publicité').replace(/MovieBox/gi, 'Koda')}
              </p>
            </div>
            <p className="text-[10px] text-slate-400 truncate mt-0.5">
              {(adConfig.pauseBanner?.subtitle || 'Passez à Koda PRO pour supprimer toutes les publicités.').replace(/MovieBox/gi, 'Koda')}
            </p>
          </div>
          {adConfig.bottomOverlay?.targetUrl || adConfig.pauseBanner?.targetUrl ? (
            <a
              href={adConfig.bottomOverlay?.targetUrl || adConfig.pauseBanner?.targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-black text-[10px] font-black shrink-0"
            >
              {adConfig.bottomOverlay?.linkText || adConfig.pauseBanner?.ctaText || 'Voir'}
            </a>
          ) : (
            onOpenVip && (
              <button
                type="button"
                onClick={onOpenVip}
                className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-black text-[10px] font-black shrink-0 cursor-pointer"
              >
                Koda PRO
              </button>
            )
          )}
        </div>
      )}

      {/* VIEW 1: CATEGORIES 2-COLUMN GRID (Capture 4) */}
      {viewMode === 'categories' && (
        <div className="px-2.5 pt-2.5">
          {loadingCats ? (
            <div className="py-20 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-white" />
              <span>Chargement des catégories...</span>
            </div>
          ) : categories.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10 p-5 space-y-3">
              <p>Impossible de charger les catégories pour le moment.</p>
              <button
                type="button"
                onClick={() => loadCategoriesWithRetry(true)}
                className="px-4 py-2 rounded-full bg-emerald-500 text-black font-black text-xs cursor-pointer active:scale-95"
              >
                Réessayer
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {categories.map((cat, idx) => {
                const catThumb = resolveAdultThumbUrl(cat.thumbnail);
                const isFeaturedCat = idx < 7;
                return (
                <React.Fragment key={cat.slug}>
                <div
                  onClick={() => handleSelectCategory(cat)}
                  className={`relative rounded-xl overflow-hidden bg-[#141418] cursor-pointer active:scale-[0.98] transition-transform group ${
                    idx === 0
                      ? 'col-span-2 aspect-[16/8.2] border border-amber-400/40 shadow-lg shadow-amber-950/30'
                      : isFeaturedCat
                        ? 'aspect-[4/3.6] border border-white/15 shadow-md'
                        : 'aspect-[4/3.1]'
                  }`}
                >
                  <ProgressiveImage
                    src={catThumb}
                    alt={cat.label}
                    priority={idx < 8}
                    containerClassName="relative w-full h-full overflow-hidden bg-[#18181f]"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallback={
                      <span className="w-9 h-9 rounded-lg border-2 border-white/30 flex items-center justify-center text-sm font-black text-white/40">
                        18+
                      </span>
                    }
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                  {cat.slug === '4k' && (
                    <span className="absolute top-2 left-2.5 px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-black uppercase tracking-wider shadow">
                      4K ULTRA HD
                    </span>
                  )}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2">
                    <span className={`${idx === 0 ? 'text-lg' : 'text-[15px]'} font-extrabold text-white drop-shadow-md leading-tight line-clamp-1`}>
                      {cat.label}
                    </span>
                    {typeof cat.videoCount === 'number' && cat.videoCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-bold text-white/85 shrink-0">
                        {cat.videoCount}
                      </span>
                    )}
                  </div>
                </div>
                {idx === 6 && (
                  <div className="col-span-2">
                    <ExoClickAdultBanner adConfig={adConfig} isVip={isVip} />
                  </div>
                )}
                </React.Fragment>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: VIDEOS 2-COLUMN LARGE GRID + TOUCH/HOVER LIVE MP4 PREVIEW */}
      {viewMode !== 'categories' && (
        <div className="px-2.5 pt-2.5 space-y-4">
          {loadingVideos && displayedVideos.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-white" />
              <span>Chargement des vidéos...</span>
            </div>
          ) : displayedVideos.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10 p-5">
              Aucune vidéo dans cette section pour l’instant.
            </div>
          ) : (
            <div onTouchMove={handleGridTouchMove} className="grid grid-cols-2 gap-3">
              {displayedVideos.map((v, idx) => (
                <React.Fragment key={v.id}>
                <AdultPreviewCard
                  video={v}
                  index={idx}
                  isActiveCard={activePreviewId === v.id}
                  previewData={activePreviewData}
                  isPreviewPlaying={previewPlayingId === v.id}
                  registerCardRef={registerCardRef}
                  onActivate={activateCard}
                  onDeactivate={deactivateCard}
                  onPreviewPlaying={handlePreviewPlaying}
                  onPreviewError={handlePreviewError}
                  onClick={handleLaunchVideo}
                  showFavoriteButton
                  isFavorite={isAdultFav(v.id)}
                  onToggleFavorite={toggleAdultFav}
                />
                {idx === 5 && (
                  <div className="col-span-2">
                    <ExoClickAdultBanner adConfig={adConfig} isVip={isVip} />
                  </div>
                )}
                </React.Fragment>
              ))}
            </div>
          )}

          {viewMode === 'videos' && hasNextPage && (
            <div className="flex justify-center pt-1 pb-4">
              <button
                type="button"
                disabled={loadingVideos}
                onClick={() => loadCategoryOrSearchVideos(selectedCategory, searchQuery, page + 1, true)}
                className="px-5 py-2.5 rounded-full bg-white text-black font-black text-xs cursor-pointer disabled:opacity-50"
              >
                {loadingVideos ? 'Chargement...' : 'Charger plus de vidéos'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* PIN Settings / Lock Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-[96] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-[330px] rounded-[22px] bg-[#1c1c1e] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-300" />
                <h3 className="text-sm font-extrabold text-white">Sécurité AdultZone</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-full bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowSettingsModal(false);
                onLockImmediately();
              }}
              className="w-full py-2.5 rounded-xl bg-rose-600/20 border border-rose-500/40 text-rose-300 text-xs font-black cursor-pointer"
            >
              Verrouiller AdultZone maintenant
            </button>

            <form onSubmit={handlePinChangeSubmit} className="space-y-2.5 pt-2 border-t border-white/10">
              <div className="text-[11px] font-bold text-slate-400">Modifier le code PIN</div>
              <input
                type="password"
                inputMode="numeric"
                value={oldPin}
                onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="Ancien code PIN"
                className="w-full rounded-xl bg-[#2c2c2e] px-3 py-2.5 text-xs text-white placeholder-[#7c7c80] focus:outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="Nouveau code PIN (4+ chiffres)"
                className="w-full rounded-xl bg-[#2c2c2e] px-3 py-2.5 text-xs text-white placeholder-[#7c7c80] focus:outline-none"
              />
              {pinMsg && <p className="text-[11px] font-bold text-center text-amber-300">{pinMsg}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#4ca2ff] text-white text-xs font-black cursor-pointer"
              >
                Enregistrer le nouveau PIN
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRO Upgrade Modal (only shown when adultProConfig.proOnly is enabled) */}
      {showProUpgradeModal && (
        <div className="fixed inset-0 z-[105] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-[330px] rounded-[22px] bg-[#141722] border border-amber-400/30 p-5 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white">
              {adultProConfig?.proTitle || 'Passez à Koda PRO'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {adultProConfig?.proMessage ||
                'Vous avez atteint la limite de vidéos gratuites. Passez à Koda PRO pour profiter d’un accès illimité.'}
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowProUpgradeModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowProUpgradeModal(false);
                  onOpenVip?.();
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-black text-xs font-black cursor-pointer"
              >
                Passer PRO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
