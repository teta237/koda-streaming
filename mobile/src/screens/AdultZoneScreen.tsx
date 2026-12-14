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
import {
  prefetchAdultStream,
  resolveAdultPreview,
  ResolvedAdultPreview,
} from '../services/nativeStreamExtractor';
import { MediaItem } from '../types';
import { ProgressiveImage } from '../components/ProgressiveImage';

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

export const AdultZoneScreen: React.FC<AdultZoneScreenProps> = ({
  pinKey,
  isVip = false,
  adultProConfig,
  onExit,
  onLockImmediately,
  onPlayVideo,
  onOpenVip,
}) => {
  const [showProUpgradeModal, setShowProUpgradeModal] = useState<boolean>(false);
  const [categories, setCategories] = useState<AdultCategoryItem[]>([]);
  const [loadingCats, setLoadingCats] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<AdultCategoryItem | null>(null);

  const [viewMode, setViewMode] = useState<'categories' | 'videos' | 'favorites' | 'history'>('categories');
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
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const [activePreviewData, setActivePreviewData] = useState<(ResolvedAdultPreview & { id: string }) | null>(null);
  const [previewPlayingId, setPreviewPlayingId] = useState<string | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollPreviewDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const cardRefsMap = useRef<Map<string, HTMLDivElement>>(new Map());
  const visibleRatiosRef = useRef<Map<string, number>>(new Map());

  const clearPreviewTimer = () => {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPreviewTimer();
      if (scrollPreviewDebounceRef.current) clearTimeout(scrollPreviewDebounceRef.current);
    };
  }, []);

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

  useEffect(() => {
    let cancelled = false;
    setLoadingCats(true);
    fetchAdultCategories()
      .then((cats) => {
        if (!cancelled) setCategories(cats);
      })
      .finally(() => {
        if (!cancelled) setLoadingCats(false);
      });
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

  const handleSelectCategory = (cat: AdultCategoryItem) => {
    clearPreviewTimer();
    setActivePreviewId(null);
    setSelectedCategory(cat);
    setViewMode('videos');
    loadCategoryOrSearchVideos(cat, '', 1, false);
  };

  const handleBack = () => {
    clearPreviewTimer();
    setActivePreviewId(null);
    if (viewMode !== 'categories') {
      setSelectedCategory(null);
      setSearchOpen(false);
      setSearchQuery('');
      setViewMode('categories');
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
    clearPreviewTimer();
    setActivePreviewId(null);

    const proOnly = Boolean(adultProConfig?.proOnly);
    const limit = adultProConfig?.freeVideoLimit ?? 3;
    if (hasExceededAdultFreeQuota(proOnly, isVip, limit, video.id)) {
      setShowProUpgradeModal(true);
      return;
    }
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

  // Scroll-driven viewport IntersectionObserver: auto-preview best centered visible card during scrolling
  useEffect(() => {
    if (viewMode === 'categories' || displayedVideos.length === 0) {
      setActivePreviewId(null);
      visibleRatiosRef.current.clear();
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;

    const pickCenteredCard = () => {
      const vpCenterY = window.innerHeight * 0.48;
      let bestId: string | null = null;
      let bestScore = -1;
      for (const [id, ratio] of visibleRatiosRef.current.entries()) {
        if (ratio < 0.45) continue;
        const el = cardRefsMap.current.get(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const cardCenter = rect.top + rect.height / 2;
        const dist = Math.abs(cardCenter - vpCenterY);
        const score = ratio * 100 - dist * 0.12;
        if (score > bestScore) {
          bestScore = score;
          bestId = id;
        }
      }
      if (bestId) {
        setActivePreviewId(bestId);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.adultId;
          if (!id) continue;
          if (entry.isIntersecting && entry.intersectionRatio > 0.25) {
            visibleRatiosRef.current.set(id, entry.intersectionRatio);
          } else {
            visibleRatiosRef.current.delete(id);
          }
        }
        if (scrollPreviewDebounceRef.current) clearTimeout(scrollPreviewDebounceRef.current);
        scrollPreviewDebounceRef.current = setTimeout(pickCenteredCard, 240);
      },
      { threshold: [0.3, 0.55, 0.85], rootMargin: '-12% 0px -18% 0px' }
    );

    cardRefsMap.current.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      if (scrollPreviewDebounceRef.current) clearTimeout(scrollPreviewDebounceRef.current);
    };
  }, [viewMode, displayedVideos]);

  // Resolve real distant preview URL when activePreviewId changes
  useEffect(() => {
    setPreviewPlayingId(null);
    if (!activePreviewId) {
      setActivePreviewData(null);
      return;
    }
    const target = displayedVideos.find((x) => x.id === activePreviewId);
    if (!target) {
      setActivePreviewData(null);
      return;
    }
    let cancelled = false;
    resolveAdultPreview(target, getBaseApiUrl())
      .then((res) => {
        if (cancelled) return;
        if (res?.url) {
          setActivePreviewData({ id: target.id, ...res });
        } else {
          setActivePreviewData(null);
        }
      })
      .catch(() => {
        if (!cancelled) setActivePreviewData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activePreviewId, displayedVideos]);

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

      {/* VIEW 1: CATEGORIES 2-COLUMN GRID (Capture 4) */}
      {viewMode === 'categories' && (
        <div className="px-2.5 pt-2.5">
          {loadingCats ? (
            <div className="py-20 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-white" />
              <span>Chargement des catégories...</span>
            </div>
          ) : categories.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10 p-5">
              Aucune catégorie disponible pour le moment. Importez des vidéos depuis le Back-Office AdultZone.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {categories.map((cat, idx) => {
                const catThumb = resolveAdultThumbUrl(cat.thumbnail);
                return (
                <div
                  key={cat.slug}
                  onClick={() => handleSelectCategory(cat)}
                  className="relative aspect-[4/3.1] rounded-xl overflow-hidden bg-[#141418] cursor-pointer active:scale-[0.98] transition-transform group"
                >
                  <ProgressiveImage
                    src={catThumb}
                    alt={cat.label}
                    priority={idx < 6}
                    containerClassName="relative w-full h-full overflow-hidden bg-[#18181f]"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallback={
                      <span className="w-9 h-9 rounded-lg border-2 border-white/30 flex items-center justify-center text-sm font-black text-white/40">
                        E
                      </span>
                    }
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                  {(cat.videoCount || 0) > 0 && (
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-white/90">
                      {cat.videoCount}
                    </span>
                  )}
                  <div className="absolute bottom-2 left-2.5 right-2">
                    <span className="text-[15px] font-extrabold text-white drop-shadow-md leading-tight line-clamp-1">
                      {cat.label}
                    </span>
                  </div>
                </div>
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
            <div className="grid grid-cols-2 gap-3">
              {displayedVideos.map((v, idx) => {
                const fav = isAdultFav(v.id);
                const videoThumb = resolveAdultThumbUrl(v.thumbnail);
                const isPreviewActive = activePreviewData?.id === v.id;
                const isPreviewVisible = isPreviewActive && previewPlayingId === v.id;
                return (
                  <div
                    key={v.id}
                    data-adult-id={v.id}
                    ref={(el) => {
                      if (el) cardRefsMap.current.set(v.id, el);
                      else cardRefsMap.current.delete(v.id);
                    }}
                    onMouseEnter={() => {
                      prefetchAdultStream(getAdultEmbedFrameUrl(v));
                      setActivePreviewId(v.id);
                    }}
                    onMouseLeave={() => {
                      clearPreviewTimer();
                      setActivePreviewId((cur) => (cur === v.id ? null : cur));
                    }}
                    onTouchStart={(e) => {
                      prefetchAdultStream(getAdultEmbedFrameUrl(v));
                      const touch = e.touches?.[0];
                      touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
                      clearPreviewTimer();
                      previewTimerRef.current = setTimeout(() => {
                        setActivePreviewId(v.id);
                      }, 120);
                    }}
                    onTouchMove={(e) => {
                      const touch = e.touches?.[0];
                      const start = touchStartRef.current;
                      if (touch && start) {
                        const dx = Math.abs(touch.clientX - start.x);
                        const dy = Math.abs(touch.clientY - start.y);
                        if (dx > 10 || dy > 10) {
                          clearPreviewTimer();
                        }
                      }
                    }}
                    onTouchCancel={() => clearPreviewTimer()}
                    onClick={() => handleLaunchVideo(v)}
                    className="flex flex-col rounded-xl overflow-hidden bg-[#141418] cursor-pointer active:scale-[0.98] transition-transform group"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
                      <ProgressiveImage
                        src={videoThumb}
                        alt={v.title}
                        priority={idx < 6}
                        containerClassName="relative w-full h-full overflow-hidden bg-[#18181f]"
                        className="w-full h-full object-cover"
                        fallback={
                          <span className="w-8 h-8 rounded-[6px] border-2 border-white/30 flex items-center justify-center text-xs font-black text-white/40">
                            E
                          </span>
                        }
                      />

                      {isPreviewActive && activePreviewData?.url && (
                        <video
                          key={`${v.id}-${activePreviewData.url}`}
                          src={activePreviewData.url}
                          autoPlay
                          muted
                          loop={activePreviewData.isClip}
                          playsInline
                          preload="metadata"
                          onLoadedMetadata={(e) => {
                            const vidEl = e.currentTarget;
                            if (activePreviewData.startSec > 0 && Number.isFinite(vidEl.duration) && vidEl.duration > activePreviewData.startSec + 2) {
                              try { vidEl.currentTime = activePreviewData.startSec; } catch {}
                            }
                          }}
                          onPlaying={() => setPreviewPlayingId(v.id)}
                          onTimeUpdate={(e) => {
                            if (!activePreviewData.isClip && activePreviewData.endSec > 0) {
                              const vidEl = e.currentTarget;
                              if (vidEl.currentTime >= activePreviewData.endSec) {
                                try {
                                  vidEl.currentTime = activePreviewData.startSec;
                                  vidEl.play().catch(() => {});
                                } catch {}
                              }
                            }
                          }}
                          onError={() => {
                            setPreviewPlayingId((cur) => (cur === v.id ? null : cur));
                            setActivePreviewData((cur) => (cur?.id === v.id ? null : cur));
                          }}
                          className={`absolute inset-0 w-full h-full object-cover z-[1] pointer-events-none transition-opacity duration-200 ${
                            isPreviewVisible ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25 pointer-events-none z-[2]" />

                      {/* Top-right white rounded duration badge */}
                      <span className="absolute top-1.5 right-1.5 z-10 px-1.5 py-0.5 rounded-[5px] bg-white/95 text-black text-[9.5px] font-black leading-none shadow">
                        {v.duration || 'HD'}
                      </span>

                      {/* Top-left subtle fav toggle */}
                      <button
                        type="button"
                        onClick={(e) => toggleAdultFav(e, v)}
                        className="absolute top-1.5 left-1.5 z-10 p-1 rounded-full bg-black/55 text-white/85 hover:text-rose-400 cursor-pointer"
                        aria-label="Favori"
                      >
                        <Heart className={`w-3.5 h-3.5 ${fav ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>

                      {/* Bottom-right live preview indicator */}
                      {isPreviewVisible ? (
                        <span className="absolute bottom-1.5 right-1.5 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[8.5px] font-black uppercase tracking-wider shadow">
                          <Play className="w-2 h-2 fill-current" />
                          Aperçu
                        </span>
                      ) : null}
                    </div>

                    <div className="px-2 py-2">
                      <p className="text-[11.5px] font-bold text-white line-clamp-2 leading-snug">
                        {v.title}
                      </p>
                    </div>
                  </div>
                );
              })}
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
