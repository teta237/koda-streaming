import React, { useState, useMemo, useEffect } from 'react';
import { MediaItem } from '../types';
import { Search, X } from 'lucide-react';
import { MediaPosterCard } from '../components/MediaPosterCard';
import { HeroBanner } from '../components/HeroBanner';

interface ExploreScreenProps {
  catalog: MediaItem[];
  onSelectMedia: (item: MediaItem) => void;
  onPlayDirect?: (item: MediaItem) => void;
  onOpenVip?: () => void;
  onOpenSearch?: () => void;
  onOpenAccount?: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  isVip?: boolean;
  initialCategory?: string;
  defaultType?: 'all' | 'movie' | 'series' | 'drama-short';
}

const CATEGORIES = [
  { id: 'all', name: 'Tous les genres' },
  { id: 'drama-short', name: '🔥 Dramas & Shorts' },
  { id: 'romance', name: '❤️ Romance & Drame' },
  { id: 'action', name: '⚡ Action & Aventure' },
  { id: 'sci-fi', name: '🚀 Science-Fiction' },
  { id: 'fantastique', name: '✨ Fantastique & Sorts' },
  { id: 'horreur', name: '👻 Horreur & Épouvante' },
  { id: 'thriller', name: '🕵️ Thriller & Enquête' },
  { id: 'animation', name: '⛩️ Animation & Mangas' },
  { id: 'comedie', name: '😂 Comédie' },
  { id: 'documentaire', name: '🎬 Documentaires' },
  { id: 'famille', name: '👨‍👩‍👧 Famille & Jeunesse' },
  { id: 'natation', name: '🏊 Natation' },
];

export const ExploreScreen: React.FC<ExploreScreenProps> = ({
  catalog,
  onSelectMedia,
  onPlayDirect,
  onOpenVip,
  onOpenSearch,
  onOpenAccount,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  isVip = false,
  initialCategory = 'all',
  defaultType = 'all',
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'series' | 'drama-short'>(defaultType);

  useEffect(() => {
    setTypeFilter(defaultType);
  }, [defaultType]);

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  const filteredItems = useMemo(() => {
    return catalog.filter((item) => {
      // 1. Text search
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (item.title || '').toLowerCase().includes(q);
        const matchesSynopsis = (item.synopsis || '').toLowerCase().includes(q);
        const matchesGenre = item.genres?.some((g) => g.toLowerCase().includes(q));
        if (!matchesTitle && !matchesSynopsis && !matchesGenre) return false;
      }

      // 2. Type filter (movie / series / drama-short)
      if (typeFilter !== 'all') {
        const isShort = item.category === 'drama-short' || (item as any).isShortDrama || item.id?.startsWith('dramawave-') || item.id?.startsWith('flextv-');
        if (typeFilter === 'drama-short' && !isShort) return false;
        if (typeFilter === 'series' && (item.type !== 'series' || isShort)) return false;
        if (typeFilter === 'movie' && item.type !== 'movie') return false;
      }

      // 3. Strict Category filter (Ensuring Science-Fiction does NOT mix with Horror!)
      if (selectedCategory !== 'all') {
        const cat = selectedCategory.toLowerCase();
        const genres = item.genres.map((g) => g.toLowerCase());
        const title = (item.title || '').toLowerCase();
        const isShort = item.category === 'drama-short' || (item as any).isShortDrama || item.id?.startsWith('dramawave-') || item.id?.startsWith('flextv-');

        if (cat === 'drama-short') {
          return isShort || genres.some((g) => g.includes('short') || g.includes('dramawave') || g.includes('flextv'));
        }

        if (cat === 'romance') {
          return genres.some((g) => g.includes('romance') || g.includes('drame') || g.includes('amour') || g.includes('drama'));
        }

        if (cat === 'fantastique') {
          return genres.some((g) => g.includes('fantastique') || g.includes('fantasy') || g.includes('magie') || g.includes('sorts')) || title.includes('sorts');
        }

        if (cat === 'documentaire') {
          return genres.some((g) => g.includes('documentaire') || g.includes('doc'));
        }

        if (cat === 'famille') {
          return genres.some((g) => g.includes('famille') || g.includes('jeunesse') || g.includes('enfant'));
        }

        const isAnime = genres.some((g) => ['animation', 'animé', 'anime', 'manga', 'japanim', 'dessin animé'].includes(g)) ||
                        ['gintama', 'lupin', 'simpson', 'toy story', 'pat’ patrouille', 'minion', 'mario', 'lego', 'avatar', 'demon slayer', 'jujutsu', 'solo leveling', 'steps', 'arcane'].some(k => title.includes(k));

        if (cat === 'horreur') {
          if (isAnime) return false;
          if (['fast & furious', 'top gun', 'simpson', 'tafiti', 'conan'].some(k => title.includes(k))) return false;
          const isHorror = genres.some((g) => g === 'horreur' || g === 'épouvante' || g === 'epouvante') ||
                           ['saw', 'conjuring', 'insidious', 'smile', 'nosferatu', 'scream', 'terrifier', 'halloween', 'anacondas', 'pitfall', 'nuit barbare'].some(k => title.includes(k));
          const isSciFiOnly = genres.some((g) => ['science-fiction', 'sci-fi'].includes(g)) && !isHorror;
          if (isSciFiOnly) return false;
          return isHorror;
        }

        if (cat === 'sci-fi') {
          if (isAnime) return false;
          const isSciFi = genres.some((g) => ['science-fiction', 'sci-fi', 'sf', 'spatial', 'cyberpunk'].includes(g)) ||
                          ['star wars', 'dune', 'matrix', 'blade runner', 'interstellar'].some(k => title.includes(k));
          const isHorror = genres.some((g) => g === 'horreur' || g === 'épouvante');
          if (isHorror && !isSciFi) return false;
          return isSciFi;
        }

        if (cat === 'animation') {
          return isAnime;
        }

        if (cat === 'thriller') {
          return genres.some((g) => g.includes('thriller') || g.includes('policier') || g.includes('crime') || g.includes('enquête'));
        }

        if (cat === 'comedie') {
          return genres.some((g) => g.includes('comédie') || g.includes('comedie') || g.includes('humour'));
        }

        if (cat === 'natation') {
          return genres.some((g) => g.includes('crawl') || g.includes('brasse') || g.includes('papillon') || g.includes('natation') || g.includes('technique'));
        }

        return genres.some((g) => g.includes(cat));
      }

      return true;
    });
  }, [catalog, searchQuery, selectedCategory, typeFilter]);

  const heroItems = useMemo(() => {
    if (defaultType !== 'movie' && defaultType !== 'series') return [];
    return catalog
      .filter((item) => {
        const isShort = item.category === 'drama-short' || (item as any).isShortDrama || item.id?.startsWith('dramawave-') || item.id?.startsWith('flextv-');
        if (isShort) return false;
        return defaultType === 'movie' ? item.type === 'movie' : item.type === 'series';
      })
      .slice(0, 6);
  }, [catalog, defaultType]);

  return (
    <div className="w-full min-h-screen pb-24 max-w-md mx-auto select-none bg-black">
      {/* Top Hero Slider strictly filtered to Movies (on Films tab) or Series (on Séries tab), hidden during search */}
      {!searchQuery.trim() && heroItems.length > 0 && (
        <div className="mb-3">
          <HeroBanner
            items={heroItems}
            onPlay={onPlayDirect || onSelectMedia}
            onOpenDetail={onSelectMedia}
            onOpenVip={onOpenVip || (() => {})}
            onOpenSearch={onOpenSearch || (() => {})}
            onOpenAccount={onOpenAccount || (() => {})}
            onOpenNotifications={onOpenNotifications}
            unreadNotificationsCount={unreadNotificationsCount}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isVip={isVip}
          />
        </div>
      )}

      <div className="px-3.5 pt-2">
      {/* Title (épuré style Netflix) */}
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-black text-white tracking-tight">
          {defaultType === 'movie' ? 'Films' : defaultType === 'series' ? 'Séries TV' : 'Catégories'}
        </h1>
        <span className="text-[11px] text-slate-400 font-medium">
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
            defaultType === 'movie'
              ? 'Rechercher un film...'
              : defaultType === 'series'
                ? 'Rechercher une série...'
                : 'Rechercher un film, une série...'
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
            { id: 'drama-short', label: '🔥 Shorts & Dramas' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTypeFilter(t.id as any)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap ${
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
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.id)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap transition-all ${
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
        <span>{filteredItems.length} résultat{filteredItems.length > 1 ? 's' : ''}</span>
        {selectedCategory !== 'all' && (
          <button onClick={() => setSelectedCategory('all')} className="text-cyan-400 hover:underline">
            Réinitialiser
          </button>
        )}
      </div>

      {/* Grid of Results */}
      {filteredItems.length > 0 ? (
        <div className="grid grid-cols-3 gap-2.5">
          {filteredItems.map((item) => (
            <MediaPosterCard
              key={item.id}
              item={item}
              onClick={onSelectMedia}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-slate-400">
          <p className="text-xs font-semibold">Aucun média trouvé dans cette catégorie.</p>
        </div>
      )}
      </div>
    </div>
  );
};
