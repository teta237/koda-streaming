import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { MediaItem } from '../types';
import { Search, X, ArrowLeft } from 'lucide-react';
import { MediaPosterCard } from '../components/MediaPosterCard';
import { HeroBanner, AppHeader } from '../components/HeroBanner';
import {
  isAnimeSamaItem,
  isAnyAnimeOrAnimation,
  isClassicMovie,
  isClassicSeries,
  isDramaShort,
  isSwimmingItem,
  normalizeCategoryKey,
} from '../utils/mediaClassification';

import { AdBannerSlot } from '../components/AdBannerSlot';
import { fuzzyFilterAndRank } from '../utils/fuzzySearch';

export type ExploreDefaultType = 'all' | 'movie' | 'series' | 'anime' | 'drama-short';

interface ExploreScreenProps {
  catalog: MediaItem[];
  onSelectMedia: (item: MediaItem) => void;
  onPlayDirect?: (item: MediaItem) => void;
  onOpenVip?: () => void;
  onOpenSearch?: () => void;
  onOpenAccount?: () => void;
  onOpenNotifications?: () => void;
  onBack?: () => void;
  unreadNotificationsCount?: number;
  isVip?: boolean;
  initialCategory?: string;
  defaultType?: ExploreDefaultType;
  pageTitle?: string;
  adConfig?: any;
}

const GENERAL_CATEGORIES = [
  { id: 'all', name: 'Tous les genres' },
  { id: 'action', name: '⚡ Action & Aventure' },
  { id: 'thriller', name: '🕵️ Thriller & Enquête' },
  { id: 'sci-fi', name: '🚀 Science-Fiction' },
  { id: 'horreur', name: '👻 Horreur & Épouvante' },
  { id: 'romance', name: '❤️ Romance & Drame' },
  { id: 'fantastique', name: '✨ Fantastique & Sorts' },
  { id: 'comedie', name: '😂 Comédie' },
  { id: '4k', name: '💎 4K Ultra HD' },
  { id: 'boxoffice', name: '🔥 Box-Office 2026' },
  { id: 'animation', name: '⛩️ Animés & Mangas' },
  { id: 'documentaire', name: '🎬 Documentaires' },
  { id: 'famille', name: '👨‍👩‍👧 Famille & Jeunesse' },
  { id: 'drama-short', name: '📱 Dramas & Shorts' },
  { id: 'natation', name: '🏊 Natation' },
];

const ANIME_CATEGORIES = [
  { id: 'all', name: 'Tous les Animés & Mangas' },
  { id: 'shonen', name: '🔥 Shōnen' },
  { id: 'action', name: '⚡ Action & Combat' },
  { id: 'fantastique', name: '✨ Fantastique & Isekai' },
  { id: 'sci-fi', name: '🚀 Sci-Fi & Mecha' },
  { id: 'romance', name: '❤️ Romance & Drame' },
  { id: 'thriller', name: '🕵️ Thriller & Mystère' },
  { id: 'horreur', name: '👻 Horreur & Seinen' },
  { id: 'comedie', name: '😂 Comédie' },
];

export const ExploreScreen: React.FC<ExploreScreenProps> = ({
  catalog,
  onSelectMedia,
  onPlayDirect,
  onOpenVip,
  onOpenSearch,
  onOpenAccount,
  onOpenNotifications,
  onBack,
  unreadNotificationsCount = 0,
  isVip = false,
  initialCategory = 'all',
  defaultType = 'all',
  pageTitle,
  adConfig,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(() =>
    normalizeCategoryKey(initialCategory)
  );
  const [typeFilter, setTypeFilter] = useState<ExploreDefaultType>(defaultType);
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTypeFilter(defaultType);
    setVisibleCount(36);
  }, [defaultType]);

  useEffect(() => {
    setSelectedCategory(normalizeCategoryKey(initialCategory || 'all'));
    setVisibleCount(36);
  }, [initialCategory]);

  useEffect(() => {
    setVisibleCount(36);
  }, [selectedCategory, typeFilter, deferredSearchQuery]);

  const categoryPills = defaultType === 'anime' ? ANIME_CATEGORIES : GENERAL_CATEGORIES;

  const filteredItems = useMemo(() => {
    const matches = catalog.filter((item) => {
      const shortItem = isDramaShort(item);
      const animeSama = isAnimeSamaItem(item);

      // 2. Type filter (movie / series / anime / drama-short)
      if (typeFilter === 'drama-short' && !shortItem) return false;
      if (typeFilter === 'anime' && !animeSama) return false;
      if (typeFilter === 'movie' && !isClassicMovie(item)) return false;
      if (typeFilter === 'series') {
        if (shortItem || animeSama) return false;
        if (!isClassicSeries(item)) return false;
      }

      // 3. Category filter
      if (selectedCategory !== 'all') {
        const cat = normalizeCategoryKey(selectedCategory);
        const genres = (item.genres || []).map((g) => g.toLowerCase());
        const title = (item.title || '').toLowerCase();

        if (cat === 'movies') return isClassicMovie(item);
        if (cat === 'series') return isClassicSeries(item);

        if (cat === 'drama-short') {
          return (
            shortItem ||
            genres.some((g) => g.includes('short') || g.includes('dramawave') || g.includes('flextv'))
          );
        }

        if (cat === 'animation') {
          return animeSama;
        }

        if (cat === '4k') {
          if (shortItem || isSwimmingItem(item)) return false;
          return Boolean(item.quality?.includes('4K')) || (item.rating || 0) >= 8.5;
        }

        if (cat === 'boxoffice') {
          if (shortItem || isSwimmingItem(item)) return false;
          return (item.year || 0) >= 2024 || Boolean(item.featured);
        }

        if (cat === 'shonen') {
          return genres.some((g) => g.includes('shonen') || g.includes('shōnen'));
        }

        if (cat === 'action') {
          return genres.some(
            (g) => g.includes('action') || g.includes('aventure') || g.includes('combat') || g.includes('guerre')
          );
        }

        if (cat === 'romance') {
          return genres.some(
            (g) => g.includes('romance') || g.includes('drame') || g.includes('amour') || g.includes('drama')
          );
        }

        if (cat === 'fantastique') {
          return (
            genres.some(
              (g) =>
                g.includes('fantastique') ||
                g.includes('fantasy') ||
                g.includes('magie') ||
                g.includes('isekai') ||
                g.includes('sorts')
            ) || title.includes('sorts')
          );
        }

        if (cat === 'documentaire') {
          return genres.some((g) => g.includes('documentaire') || g.includes('doc'));
        }

        if (cat === 'famille') {
          return genres.some((g) => g.includes('famille') || g.includes('familial') || g.includes('jeunesse') || g.includes('enfant'));
        }

        const isAnyAnime = isAnyAnimeOrAnimation(item);

        if (cat === 'horreur') {
          if (defaultType !== 'anime' && isAnyAnime) return false;
          const isHorror =
            genres.some((g) => g.includes('horreur') || g.includes('épouvante') || g.includes('epouvante') || g.includes('seinen')) ||
            ['saw', 'conjuring', 'insidious', 'smile', 'nosferatu', 'scream', 'terrifier', 'halloween', 'anacondas', 'pitfall'].some((k) =>
              title.includes(k)
            );
          return isHorror;
        }

        if (cat === 'sci-fi') {
          if (defaultType !== 'anime' && isAnyAnime) return false;
          return (
            genres.some((g) => ['science-fiction', 'sci-fi', 'sf', 'spatial', 'cyberpunk', 'mecha'].some((k) => g.includes(k))) ||
            ['star wars', 'dune', 'matrix', 'blade runner', 'interstellar'].some((k) => title.includes(k))
          );
        }

        if (cat === 'thriller') {
          return genres.some(
            (g) => g.includes('thriller') || g.includes('policier') || g.includes('crime') || g.includes('enquête') || g.includes('mystère')
          );
        }

        if (cat === 'comedie') {
          return genres.some((g) => g.includes('comédie') || g.includes('comedie') || g.includes('humour'));
        }

        if (cat === 'natation') {
          return isSwimmingItem(item);
        }

        return genres.some((g) => g.includes(cat)) || title.includes(cat);
      }

      return true;
    });

    // Si recherche active : classement intelligent par pertinence floue (style Google)
    if (deferredSearchQuery.trim() !== '') {
      return fuzzyFilterAndRank(matches, deferredSearchQuery, (item) => ({
        primary: item.title || '',
        secondary: (item as any).originalTitle || '',
        tags: [...(item.genres || []), ...((item as any).cast || []), item.language || '', item.category || ''],
        body: item.synopsis || '',
      }));
    }

    // Prioritize classic live-action TV series first on Séries view
    if (defaultType === 'series' || typeFilter === 'series') {
      return [...matches].sort((a, b) => {
        const aAnim = isAnyAnimeOrAnimation(a) ? 1 : 0;
        const bAnim = isAnyAnimeOrAnimation(b) ? 1 : 0;
        if (aAnim !== bAnim) return aAnim - bAnim;
        return (b.year || 0) - (a.year || 0);
      });
    }

    return matches;
  }, [catalog, deferredSearchQuery, selectedCategory, typeFilter, defaultType]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );
  const hasMoreItems = visibleCount < filteredItems.length;

  useEffect(() => {
    if (!hasMoreItems) return;
    const el = loadMoreRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredItems.length, prev + 36));
        }
      },
      { rootMargin: '500px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMoreItems, filteredItems.length]);

  const heroItems = useMemo(() => {
    if (defaultType !== 'movie' && defaultType !== 'series' && defaultType !== 'anime') return [];
    return filteredItems.slice(0, 6);
  }, [filteredItems, defaultType]);

  const activeCategoryObj = categoryPills.find((c) => c.id === selectedCategory);
  const resolvedHeading =
    pageTitle ||
    (defaultType === 'anime'
      ? 'Animés & Mangas'
      : defaultType === 'movie'
        ? 'Films'
        : defaultType === 'series'
          ? 'Séries TV'
          : activeCategoryObj && selectedCategory !== 'all'
            ? activeCategoryObj.name
            : 'Explorer le catalogue');

  return (
    <div className="w-full min-h-screen pb-24 max-w-6xl mx-auto select-none bg-black">
      <AppHeader
        onOpenAccount={onOpenAccount || (() => {})}
        onOpenSearch={onOpenSearch || (() => {})}
        onOpenNotifications={onOpenNotifications}
        unreadNotificationsCount={unreadNotificationsCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
      {/* Top Hero Slider strictly filtered to current section */}
      {!searchQuery.trim() && heroItems.length > 0 && (
        <div className="mb-3">
          <HeroBanner
            items={heroItems}
            onPlay={onPlayDirect || onSelectMedia}
            onOpenDetail={onSelectMedia}
            isVip={isVip}
            adConfig={adConfig}
            pageKey={defaultType === 'series' ? 'series' : defaultType === 'anime' ? 'animes' : 'movies'}
          />
        </div>
      )}

      <div className="px-3.5 pt-2">
        {/* Title Row */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white active:scale-95 transition-transform cursor-pointer shrink-0"
                aria-label="Retour"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-lg font-black text-white tracking-tight truncate">
                {resolvedHeading}
              </h1>
              {defaultType === 'anime' && (
                <p className="text-[10px] text-emerald-400/90 font-semibold">
                  Source unifiée Anime-Sama • Animés &amp; Mangas
                </p>
              )}
            </div>
          </div>
          <span className="text-[11px] text-slate-400 font-medium shrink-0">
            {filteredItems.length} titre{filteredItems.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* Single Clean Search Bar */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              defaultType === 'anime'
                ? 'Rechercher un animé ou manga...'
                : defaultType === 'movie'
                  ? 'Rechercher un film...'
                  : defaultType === 'series'
                    ? 'Rechercher une série...'
                    : 'Rechercher un film, une série, un animé...'
            }
            className="w-full py-2 pl-9 pr-8 rounded-full bg-[#1b2230] text-xs text-white placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-slate-300"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Type Filter Pills (only shown in generic Explore mode) */}
        {defaultType === 'all' && (
          <div className="flex items-center gap-1.5 mb-2.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'Tout' },
              { id: 'movie', label: 'Films' },
              { id: 'series', label: 'Séries TV' },
              { id: 'anime', label: '⛩️ Animés & Mangas' },
              { id: 'drama-short', label: '🔥 Shorts & Dramas' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTypeFilter(t.id as ExploreDefaultType)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-cyan-500 text-black font-extrabold shadow-sm'
                    : 'bg-[#1b2230] text-slate-300 hover:bg-[#252e40]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar mb-3 pb-1">
          {categoryPills.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === c.id
                  ? 'bg-emerald-500 text-black font-extrabold'
                  : 'bg-[#1b2230] text-slate-400 hover:text-white'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Results Header */}
        <div className="text-[11px] text-slate-400 mb-2.5 flex items-center justify-between">
          <span>
            {filteredItems.length} résultat{filteredItems.length > 1 ? 's' : ''}
          </span>
          {(selectedCategory !== 'all' || (defaultType === 'all' && typeFilter !== 'all')) && (
            <button
              onClick={() => {
                setSelectedCategory('all');
                if (defaultType === 'all') setTypeFilter('all');
              }}
              className="text-cyan-400 hover:underline cursor-pointer"
            >
              Réinitialiser
            </button>
          )}
        </div>

        {/* Bannière horizontale stratégique (Films / Séries / Animés — invisible si vide) */}
        <AdBannerSlot
          slotId={defaultType === 'series' ? 'series_banner' : defaultType === 'anime' ? 'animes_banner' : 'movies_banner'}
          adConfig={adConfig}
          isVip={isVip}
          className="px-0"
        />

        {/* Grid of Results (Paginée 36 par 36 pour une fluidité instantanée même avec 15 000+ films) */}
        {visibleItems.length > 0 ? (
          <>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
              {visibleItems.map((item, idx) => (
                <React.Fragment key={item.id}>
                  <MediaPosterCard
                    item={item}
                    onClick={onSelectMedia}
                    fullWidth
                  />
                  {(idx === 11 || idx === 29 || idx === 47) && (
                    <div className="col-span-full">
                      <AdBannerSlot
                        slotId={defaultType === 'series' ? 'series_banner' : defaultType === 'anime' ? 'animes_banner' : 'movies_banner'}
                        adConfig={adConfig}
                        isVip={isVip}
                        className="px-0"
                      />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
            {hasMoreItems && (
              <div ref={loadMoreRef} className="mt-5 mb-2 flex flex-col items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(filteredItems.length, prev + 36))}
                  className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-slate-200 active:scale-95 transition-transform cursor-pointer"
                >
                  Charger plus ({visibleItems.length} / {filteredItems.length})
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-16 text-slate-400">
            <p className="text-xs font-semibold">Aucun média trouvé dans cette catégorie.</p>
          </div>
        )}
      </div>
    </div>
  );
};
