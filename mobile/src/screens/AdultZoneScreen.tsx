import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Settings,
  Heart,
  History,
  Search,
  X,
  Lock,
  Loader2,
} from 'lucide-react';
import {
  AdultCategoryItem,
  AdultVideoItem,
  fetchAdultCategories,
  fetchAdultVideos,
  changeAdultPin,
} from '../services/api';
import { prefetchAdultStream } from '../services/nativeStreamExtractor';
import { MediaItem } from '../types';

function getAdultEmbedFrameUrl(v: AdultVideoItem): string {
  if (v.embedUrl && v.embedUrl.includes('/embedframe/')) return v.embedUrl;
  const eid = v.eid || (v.sourceUrl || '').match(/\/video\.([a-z0-9]+)\//i)?.[1];
  return eid ? `https://www.xvideos.com/embedframe/${eid}` : v.sourceUrl;
}

interface AdultZoneScreenProps {
  pinKey: string;
  onExit: () => void;
  onLockImmediately: () => void;
  onPlayVideo: (mediaItem: MediaItem) => void;
}

const ADULT_FAV_KEY = 'koda_adult_favorites_v1';
const ADULT_HIST_KEY = 'koda_adult_history_v1';

export const AdultZoneScreen: React.FC<AdultZoneScreenProps> = ({
  pinKey,
  onExit,
  onLockImmediately,
  onPlayVideo,
}) => {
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
    setSelectedCategory(cat);
    setViewMode('videos');
    loadCategoryOrSearchVideos(cat, '', 1, false);
  };

  const handleBack = () => {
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
    setAdultHistory((prev) => {
      const next = [video, ...prev.filter((h) => h.id !== video.id)].slice(0, 60);
      try {
        localStorage.setItem(ADULT_HIST_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    const iframeUrl = getAdultEmbedFrameUrl(video);
    const mediaObj: MediaItem = {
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
      poster: video.thumbnail,
      backdrop: video.thumbnail,
      directVideoUrl: iframeUrl,
      servers: [
        {
          id: `${video.id}-xv`,
          name: `Serveur 1 [XVideos ${video.quality || 'HD'}]`,
          host: 'xvideos',
          quality: (video.quality as any) || '1080p FHD',
          embedUrl: iframeUrl,
          status: 'online',
        },
      ],
    };
    onPlayVideo(mediaObj);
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
              {categories.map((cat) => (
                <div
                  key={cat.slug}
                  onClick={() => handleSelectCategory(cat)}
                  className="relative aspect-[4/3.1] rounded-xl overflow-hidden bg-[#141418] cursor-pointer active:scale-[0.98] transition-transform group"
                >
                  {cat.thumbnail ? (
                    <img
                      src={cat.thumbnail}
                      alt={cat.label}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#18181f]">
                      <span className="w-9 h-9 rounded-lg border-2 border-white/30 flex items-center justify-center text-sm font-black text-white/40">
                        E
                      </span>
                    </div>
                  )}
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: VIDEOS 3-COLUMN GRID (Capture 5) */}
      {viewMode !== 'categories' && (
        <div className="px-2 pt-2.5 space-y-4">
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
            <div className="grid grid-cols-3 gap-2">
              {displayedVideos.map((v) => {
                const fav = isAdultFav(v.id);
                return (
                  <div
                    key={v.id}
                    onTouchStart={() => prefetchAdultStream(getAdultEmbedFrameUrl(v))}
                    onMouseEnter={() => prefetchAdultStream(getAdultEmbedFrameUrl(v))}
                    onClick={() => handleLaunchVideo(v)}
                    className="relative aspect-[3/3.35] rounded-xl overflow-hidden bg-[#141418] cursor-pointer active:scale-95 transition-transform group"
                  >
                    {v.thumbnail ? (
                      <img
                        src={v.thumbnail}
                        alt={v.title}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#18181f]">
                        <span className="w-8 h-8 rounded-[6px] border-2 border-white/30 flex items-center justify-center text-xs font-black text-white/40">
                          E
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent pointer-events-none" />

                    {/* Top-right white rounded duration badge (Capture 5) */}
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-[5px] bg-white/95 text-black text-[9px] font-black leading-none shadow">
                      {v.duration || 'HD'}
                    </span>

                    {/* Top-left subtle fav toggle */}
                    <button
                      type="button"
                      onClick={(e) => toggleAdultFav(e, v)}
                      className="absolute top-1.5 left-1.5 p-1 rounded-full bg-black/50 text-white/80 hover:text-rose-400 cursor-pointer"
                      aria-label="Favori"
                    >
                      <Heart className={`w-3 h-3 ${fav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>

                    {/* Bottom 2-line white title */}
                    <p className="absolute bottom-1.5 left-1.5 right-1.5 text-[10px] font-bold text-white line-clamp-2 leading-tight drop-shadow">
                      {v.title}
                    </p>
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
    </div>
  );
};
