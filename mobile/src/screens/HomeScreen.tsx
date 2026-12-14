import React, { useMemo, useState } from 'react';
import { MediaItem } from '../types';
import { HeroBanner } from '../components/HeroBanner';
import { PlatformLogoStrip, PlatformMiniBadge } from '../components/PlatformLogoStrip';
import { MediaRow } from '../components/MediaRow';
import { Play, Search, X } from 'lucide-react';
import { optimizeImageUrl } from '../utils/imageOptim';

const isAnimeItem = (m: MediaItem) => {
  const g = (m.genres || []).map((x) => x.toLowerCase());
  const t = (m.title || '').toLowerCase();
  return (
    g.some((x) => ['animation', 'anime', 'manga', 'japanim'].includes(x)) ||
    ['solo leveling', 'demon slayer', 'jujutsu', 'dandadan', 'attack on titan', 'naruto', 'one piece', 'bleach', 'chainsaw', 'kaiju', 'frieren', 'death note', 'spy x family', 'blue lock', 'steps'].some((k) => t.includes(k))
  );
};

const isSwimmingItem = (m: MediaItem) => {
  const g = (m.genres || []).map((x) => x.toLowerCase());
  return g.some((x) => ['crawl', 'brasse', 'papillon', 'natation', 'swim', 'technique', 'respiration'].includes(x));
};

const isDramaShort = (m: MediaItem): boolean => {
  const t = (m.title || '').toLowerCase();
  const g = (m.genres || []).map((x) => x.toLowerCase());
  return (
    m.id.startsWith('flextv-') ||
    m.id.startsWith('dramapops-') ||
    m.id.startsWith('reelshort-') ||
    m.id.startsWith('shortmax-') ||
    m.id.startsWith('drama-short-') ||
    m.type === ('short-drama' as any) ||
    m.category === 'drama-short' ||
    m.category === 'drama' ||
    g.some((x) => ['short drama', 'drama short', 'shorts', 'short', 'dramabox', 'dramawave', 'netshort', 'mini-série', 'vertical', 'flextv', 'reelshort'].includes(x)) ||
    Boolean(m.isShortDrama) ||
    t.includes('drama') ||
    t.includes('ceo') ||
    t.includes('heiress') ||
    t.includes('billionaire') ||
    t.includes('wedding takeover') ||
    t.includes('operation love')
  );
};

const isRealSeries = (m: MediaItem): boolean => {
  if (isAnimeItem(m) || isSwimmingItem(m) || isDramaShort(m)) return false;
  const t = (m.title || '').toLowerCase();
  const orig = (m.originalTitle || '').toLowerCase();

  if (/\b(film|movie|le\s*film)\b/i.test(t) || /\b(film|movie)\b/i.test(orig)) {
    return false;
  }
  if (Array.isArray(m.seasons) && m.seasons.length > 0 && m.seasons.some((s) => Array.isArray(s.episodes) && s.episodes.length > 0)) {
    return true;
  }
  if (/\b(saison\s*\d+|season\s*\d+|s\d+\b)/i.test(t)) {
    return true;
  }
  return m.type === 'series' && !t.includes('film') && !t.includes('movie');
};

const isRealMovie = (m: MediaItem): boolean => {
  if (isAnimeItem(m) || isSwimmingItem(m) || isDramaShort(m)) return false;
  return !isRealSeries(m);
};

interface HomeScreenProps {
  catalog: MediaItem[];
  history: { item: MediaItem; progressPercent: number; timestamp: number }[];
  onSelectMedia: (item: MediaItem) => void;
  onPlayDirect: (item: MediaItem) => void;
  onOpenShorts?: (item: MediaItem) => void;
  onOpenVip: () => void;
  onSelectPlatform: (platformId: string) => void;
  onSeeAllCategory: (categoryName: string) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isVip: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  catalog,
  history,
  onSelectMedia,
  onPlayDirect,
  onOpenShorts,
  onOpenVip,
  onSelectPlatform,
  onSeeAllCategory,
  onOpenSearch,
  onOpenAccount,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  searchQuery,
  onSearchChange,
  isVip,
}) => {
  const [selectedQuickFilter, setSelectedQuickFilter] = useState<string>('all');
  const [isSearchActive, setIsSearchActive] = useState<boolean>(false);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = isSearchActive || trimmedQuery.length > 0;
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    return catalog.filter((m) => {
      const t = (m.title || '').toLowerCase();
      const ot = ((m as any).originalTitle || '').toLowerCase();
      const s = (m.synopsis || '').toLowerCase();
      const g = (m.genres || []).map((x) => x.toLowerCase()).join(' ');
      const l = (m.language || '').toLowerCase();
      return (
        t.includes(trimmedQuery) ||
        ot.includes(trimmedQuery) ||
        s.includes(trimmedQuery) ||
        g.includes(trimmedQuery) ||
        l.includes(trimmedQuery)
      );
    });
  }, [catalog, trimmedQuery]);

  // Classification Helpers already hoisted at module scope for useMemo performance

  // 1. TENDANCES FILMS (STRICTEMENT Films réels Live-Action, AUCUNE série ni animé)
  const { trendingMovies, trendingSeries, dramaShortsList, animes } = useMemo(() => {
    const tMovies: MediaItem[] = [];
    const tSeries: MediaItem[] = [];
    const dShorts: MediaItem[] = [];
    const animList: MediaItem[] = [];
    for (const m of catalog) {
      const anime = isAnimeItem(m);
      const swim = isSwimmingItem(m);
      const shortD = isDramaShort(m);
      if (shortD) dShorts.push(m);
      if (anime && !swim && !shortD) animList.push(m);
      if (isRealMovie(m)) tMovies.push(m);
      else if (isRealSeries(m)) tSeries.push(m);
    }
    return { trendingMovies: tMovies, trendingSeries: tSeries, dramaShortsList: dShorts, animes: animList };
  }, [catalog]);

  const { horror, scifi } = useMemo(() => {
    const horList: MediaItem[] = [];
    const sfList: MediaItem[] = [];
    for (const m of catalog) {
      if (isAnimeItem(m) || isSwimmingItem(m) || isDramaShort(m)) continue;
      const g = (m.genres || []).map((x) => x.toLowerCase());
      const t = (m.title || '').toLowerCase();
      const isHorror =
        g.some((x) => ['horreur', 'épouvante', 'epouvante', 'terror', 'slasher', 'gore', 'démon', 'possession'].includes(x)) ||
        ['saw', 'conjuring', 'insidious', 'smile', 'nosferatu', 'it', 'scream', 'terrifier', 'halloween'].some((k) => t.includes(k));
      const isSciFi =
        g.some((x) => ['science-fiction', 'sci-fi', 'sf', 'spatial', 'cyberpunk'].includes(x)) ||
        ['blade runner', 'dune', 'matrix', 'star wars', 'interstellar'].some((k) => t.includes(k));
      if (isHorror && !g.some((x) => ['science-fiction', 'sci-fi', 'sf', 'spatial'].includes(x))) horList.push(m);
      if (isSciFi && !g.some((x) => ['horreur', 'épouvante'].includes(x))) sfList.push(m);
    }
    return { horror: horList, scifi: sfList };
  }, [catalog]);

  const { action, thriller, swimming, ultraHd, boxOffice, homeHeroItems } = useMemo(() => {
    const actList: MediaItem[] = [];
    const thrList: MediaItem[] = [];
    const swimList: MediaItem[] = [];
    const uhdList: MediaItem[] = [];
    const boList: MediaItem[] = [];
    const heroList: MediaItem[] = [];
    for (const m of catalog) {
      const anime = isAnimeItem(m);
      const swim = isSwimmingItem(m);
      const shortD = isDramaShort(m);
      if (swim) swimList.push(m);
      if (!swim && !shortD) {
        if (m.quality?.includes('4K') || (m.rating || 0) >= 9.4) uhdList.push(m);
        if (boList.length < 9) boList.push(m);
        if (heroList.length < 6) heroList.push(m);
      }
      if (!anime && !swim && !shortD) {
        const g = (m.genres || []).map((x) => x.toLowerCase());
        if (g.some((x) => ['action', 'aventure', 'combat', 'guerre'].includes(x))) actList.push(m);
        if (g.some((x) => ['thriller', 'policier', 'crime', 'enquête'].includes(x))) thrList.push(m);
      }
    }
    return { action: actList, thriller: thrList, swimming: swimList, ultraHd: uhdList, boxOffice: boList, homeHeroItems: heroList };
  }, [catalog]);

  const quickFilters = [
    { id: 'all', label: 'Tout' },
    { id: 'movies', label: 'Films' },
    { id: 'series', label: 'Séries' },
    { id: 'animes', label: 'Animés' },
    { id: '4k', label: '4K Ultra HD' },
    { id: 'natation', label: 'Natation' },
  ];

  return (
    <div className="w-full pb-28 max-w-md mx-auto space-y-2 pt-0 select-none bg-black border-none">
      {isSearching ? (
        <div className="px-3.5 pt-3 pb-4 space-y-4">
          {/* Barre de recherche sticky en haut (la bannière slide est masquée) */}
          <div className="sticky top-0 z-30 bg-black/95 backdrop-blur-md pt-1 pb-2.5 flex items-center gap-2 border-b border-white/10">
            <div className="flex-1 flex items-center bg-[#141a26] border border-white/15 rounded-xl px-3 py-2 focus-within:border-emerald-400">
              <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher un film, série, animé, drama..."
                className="w-full bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="text-slate-400 hover:text-white ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                setIsSearchActive(false);
              }}
              className="text-xs font-bold text-slate-300 hover:text-white px-2 py-1.5 shrink-0"
            >
              Annuler
            </button>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              {trimmedQuery ? `Résultats pour « ${searchQuery.trim()} »` : 'Tapez pour rechercher'}
            </h3>
            {trimmedQuery && (
              <span className="text-[11px] font-bold text-emerald-400">
                {searchResults.length} titre{searchResults.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          {trimmedQuery && searchResults.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10">
              Aucun résultat trouvé pour « {searchQuery.trim()} ».
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {(trimmedQuery ? searchResults : catalog.slice(0, 18)).map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (isDramaShort(item) && onOpenShorts) {
                      onOpenShorts(item);
                    } else {
                      onSelectMedia(item);
                    }
                  }}
                  className="cursor-pointer group active:scale-95 transition-transform"
                >
                  <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#101622] border border-white/10">
                    <img
                      src={optimizeImageUrl(item.poster, 'poster')}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {item.platform && (
                      <PlatformMiniBadge
                        platformId={item.platform}
                        className="absolute top-1 left-1 z-10 pointer-events-none"
                      />
                    )}
                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[8px] font-black text-emerald-300">
                      {isDramaShort(item) ? 'SHORT' : item.type === 'series' ? 'SÉRIE' : 'FILM'}
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-white line-clamp-2 mt-1 leading-tight">
                    {item.title}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
      {/* 1. HERO TOP BANNER (HAUTEUR COMPACTE 330px, FOND TOTALEMENT VISIBLE) */}
      <HeroBanner
        items={homeHeroItems.length > 0 ? homeHeroItems : catalog.slice(0, 6)}
        onPlay={onPlayDirect}
        onOpenDetail={onSelectMedia}
        onOpenVip={onOpenVip}
        onOpenSearch={() => {
          setIsSearchActive(true);
          onOpenSearch();
        }}
        onOpenAccount={onOpenAccount}
        onOpenNotifications={onOpenNotifications}
        unreadNotificationsCount={unreadNotificationsCount}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        isVip={isVip}
      />

      {/* 2. BLOCS PLATEFORMES STREAMING EN FOND BLANC (NETFLIX, DISNEY+, PRIME VIDEO, APPLE TV+...) */}
      <PlatformLogoStrip onSelectPlatform={onSelectPlatform} />

      {/* 3. REPRENDRE LA LECTURE (AU-DESSUS, AVANT TOUS LES AUTRES BLOCS COMME DEMANDÉ) */}
      {history.length > 0 && selectedQuickFilter === 'all' && (
        <div className="w-full py-1.5 select-none bg-black">
          <div className="flex items-center justify-between px-3.5 mb-1.5">
            <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight flex items-center gap-1.5">
              <span>Reprendre la lecture</span>
            </h3>
          </div>

          <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar px-3.5 pb-1">
            {history.slice(0, 5).map((h) => (
              <div
                key={h.item.id}
                onClick={() => onPlayDirect(h.item)}
                className="relative flex flex-col flex-shrink-0 w-[140px] cursor-pointer group active:scale-95 transition-transform"
              >
                <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-[#0d121c] shadow-md border border-white/10">
                  <img
                    src={optimizeImageUrl(h.item.backdrop || h.item.poster, 'thumb')}
                    alt={h.item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <div className="w-8 h-8 rounded-full bg-cyan-400/90 text-black flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>

                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${Math.max(h.progressPercent, 20)}%` }}
                    />
                  </div>
                </div>

                <h4 className="text-[11px] font-semibold text-slate-200 line-clamp-1 mt-1">
                  {h.item.title}
                </h4>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. TRENDING MOVIES (PAR LA SUITE : FILMS TENDANCES AVANT TRENDING SERIES) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'movies') && trendingMovies.length > 0 && (
        <MediaRow
          title="Trending Movies"
          items={trendingMovies}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Trending Movies')}
        />
      )}

      {/* 5. TRENDING SERIES (SÉRIES TENDANCES APRÈS LES FILMS) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'series') && trendingSeries.length > 0 && (
        <MediaRow
          title="Trending Series"
          items={trendingSeries}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Trending Series')}
        />
      )}

      {/* 6. DRAMAS SHORTS (SECTION DÉDIÉE AUX DRAMAS COURTS / DRAMABOX / DRAMAWAVE) */}
      {dramaShortsList.length > 0 && (
        <div className="w-full py-2 select-none bg-black">
          <div className="flex items-center justify-between px-3.5 mb-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-gradient-to-r from-rose-500 to-amber-500 text-black font-black text-[10px] uppercase tracking-wider">
                Shorts
              </span>
              <h3 className="text-sm sm:text-base font-black text-white tracking-tight">
                Dramas & Mini-Séries
              </h3>
            </div>
            <button
              onClick={() => onSeeAllCategory('Dramas Shorts')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              Voir tout
            </button>
          </div>

          <div className="flex items-start gap-3 overflow-x-auto no-scrollbar px-3.5 pb-1">
            {dramaShortsList.slice(0, 20).map((drama) => {
              const epTotal = drama.seasons?.[0]?.episodes?.length || drama.episodesCount || 80;
              return (
                <div
                  key={drama.id}
                  onClick={() => (onOpenShorts ? onOpenShorts(drama) : onSelectMedia(drama))}
                  className="relative flex flex-col flex-shrink-0 w-[115px] sm:w-[130px] cursor-pointer group active:scale-95 transition-transform"
                >
                  <div className="relative aspect-[9/16] w-full rounded-xl overflow-hidden bg-[#0d121c] shadow-lg border border-white/10 group-hover:border-rose-500/50 transition-colors">
                    <img
                      src={optimizeImageUrl(drama.poster, 'poster')}
                      alt={drama.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    {/* Badge Haut Droit : VF • VOSTFR ou Doublé (Aligné strictement en haut à droite) */}
                    <div className="absolute top-1.5 right-1.5 pointer-events-none z-10">
                      <span className="px-1.5 py-0.5 rounded bg-black/85 border border-emerald-400/80 text-emerald-300 font-black text-[8px] tracking-tight shadow">
                        {drama.language?.includes('VOSTFR') ? 'VOSTFR' : 'VF • VOSTFR'}
                      </span>
                    </div>

                    {/* Badge Bas : Épisodes (ex 80 Éps) */}
                    <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none">
                      <span className="px-1.5 py-0.5 rounded bg-black/80 text-amber-300 font-extrabold text-[8.5px] shadow">
                        ⭐ {drama.rating || '9,2'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-600/90 text-white font-black text-[8px] shadow">
                        {epTotal} Éps
                      </span>
                    </div>

                    {/* Play Icon Hover */}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </div>

                  <h4 className="text-[11.5px] font-bold text-white line-clamp-1 mt-1.5 group-hover:text-rose-400 transition-colors">
                    {drama.title}
                  </h4>
                  <p className="text-[9.5px] text-slate-400 line-clamp-1">
                    {drama.genres?.[0] || 'Drama'} • Format Vertical
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. ANIMÉS & MANGAS (UNIQUEMENT Animés & Mangas, STRICTEMENT SÉPARÉS) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'animes') && animes.length > 0 && (
        <MediaRow
          title="Animés & Mangas"
          items={animes}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Animés')}
        />
      )}

      {/* 8. 4K ULTRA HD */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === '4k') && (
        <MediaRow
          title="Films & Séries 4K Ultra HD"
          items={ultraHd}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('4K Ultra HD')}
        />
      )}

      {/* 9. BOX-OFFICE 2026 */}
      {selectedQuickFilter === 'all' && (
        <MediaRow
          title="Box-Office 2026"
          items={boxOffice}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Box-Office 2026')}
        />
      )}

      {/* 10. HORREUR & ÉPOUVANTE (STRICTEMENT HORREUR, AUCUN SF NI COMÉDIE) */}
      {horror.length > 0 && selectedQuickFilter === 'all' && (
        <MediaRow
          title="Horreur & Épouvante (Frissons & Terreur)"
          items={horror}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Horreur')}
        />
      )}

      {/* 11. SCIENCE-FICTION & MONDES PARALLÈLES (STRICTEMENT SF, AUCUN HORREUR) */}
      {scifi.length > 0 && selectedQuickFilter === 'all' && (
        <MediaRow
          title="Science-Fiction & Mondes Parallèles"
          items={scifi}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Science-Fiction')}
        />
      )}

      {/* 12. ACTION & AVENTURE */}
      {action.length > 0 && selectedQuickFilter === 'all' && (
        <MediaRow
          title="Action & Aventure"
          items={action}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Action')}
        />
      )}

      {/* 13. THRILLER & ENQUÊTES */}
      {thriller.length > 0 && selectedQuickFilter === 'all' && (
        <MediaRow
          title="Thriller & Enquêtes"
          items={thriller}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Thriller')}
        />
      )}

      {/* 14. MASTERCLASSES NATATION (SECTION SPORT EXCLUSIVE) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'natation') && swimming.length > 0 && (
        <MediaRow
          title="Masterclasses Natation & Entraînements"
          items={swimming}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Natation')}
        />
      )}
        </>
      )}
    </div>
  );
};
