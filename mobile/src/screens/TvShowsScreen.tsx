import React, { useMemo, useState } from 'react';
import { Menu, Search, X, Star, Tv } from 'lucide-react';
import { MediaItem } from '../types';
import { PlatformLogoStrip, PlatformMiniBadge } from '../components/PlatformLogoStrip';

interface TvShowsScreenProps {
  catalog: MediaItem[];
  onOpenMenu: () => void;
  onSelectMedia: (item: MediaItem) => void;
}

type TvTab = 'trending' | 'recent' | 'popular';

export const TvShowsScreen: React.FC<TvShowsScreenProps> = ({
  catalog,
  onOpenMenu,
  onSelectMedia,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<TvTab>('trending');
  const [selectedPlatform, setSelectedPlatform] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(48);

  // Show platform-tagged Movies & Series (excluding vertical short dramas)
  const baseShows = useMemo(() => {
    return catalog.filter((item) => {
      const isShort =
        item.category === 'drama-short' ||
        Boolean((item as any).isShortDrama) ||
        item.type === ('short-drama' as any);
      if (isShort) return false;
      const hasPlatform =
        Boolean(item.platform) ||
        (Array.isArray(item.platforms) && item.platforms.length > 0);
      return hasPlatform || item.type === 'series';
    });
  }, [catalog]);

  const filteredItems = useMemo(() => {
    const cleanQ = query.trim().toLowerCase();
    let list = baseShows.filter((item) => {
      if (selectedPlatform) {
        const plats = Array.isArray(item.platforms) ? item.platforms : [];
        if (item.platform !== selectedPlatform && !plats.includes(selectedPlatform)) {
          return false;
        }
      }
      if (cleanQ) {
        const hay = `${item.title || ''} ${(item as any).originalTitle || ''} ${(item.genres || []).join(' ')}`.toLowerCase();
        if (!hay.includes(cleanQ)) return false;
      }
      return true;
    });

    if (activeSubTab === 'recent') {
      list = [...list].sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    } else if (activeSubTab === 'popular') {
      list = [...list].sort(
        (a, b) =>
          Number((b as any).imdbRating || b.rating || 0) -
          Number((a as any).imdbRating || a.rating || 0)
      );
    }
    return list;
  }, [baseShows, selectedPlatform, query, activeSubTab]);

  return (
    <div className="w-full min-h-screen pb-24 max-w-6xl mx-auto bg-black text-white select-none">
      {/* Top Header with far-left Menu icon */}
      <div className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenMenu}
              className="p-1.5 rounded-lg text-white/90 hover:bg-white/10 active:scale-95 transition-transform cursor-pointer"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Tv className="w-4 h-4 text-emerald-400 shrink-0" />
              <h1 className="text-sm font-black uppercase tracking-wider text-white truncate">
                TV SHOWS
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setQuery('');
                return !prev;
              });
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Rechercher TV Shows"
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>

        {/* Sub-tabs matching reference: TENDANCES | NOUVEAUTÉS | POPULAIRES */}
        <div className="flex items-center gap-6 px-4 pt-1 border-b border-white/5">
          {[
            { id: 'trending', label: 'TENDANCES' },
            { id: 'recent', label: 'NOUVEAUTÉS' },
            { id: 'popular', label: 'POPULAIRES' },
          ].map((t) => {
            const active = activeSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveSubTab(t.id as TvTab)}
                className={`pb-2.5 text-[11px] font-black tracking-wide border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-white border-[#3b82f6]'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {searchOpen && (
          <div className="px-3.5 py-2 border-t border-white/10 bg-[#0b0e16]">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher Netflix, Apple TV, Prime Video..."
              className="w-full bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-white/40"
            />
          </div>
        )}
      </div>

      {/* White Platform Logo Strip (Netflix, Disney+, Prime Video, Apple TV+...) */}
      <div className="pt-2">
        <PlatformLogoStrip
          activePlatformId={selectedPlatform}
          onSelectPlatform={(pid) =>
            setSelectedPlatform((prev) => (prev === pid ? null : pid))
          }
        />
      </div>

      {/* Active filter chip + result counter */}
      <div className="px-3.5 py-1.5 flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-300">
            {filteredItems.length} programme{filteredItems.length > 1 ? 's' : ''}
          </span>
          {selectedPlatform && (
            <button
              type="button"
              onClick={() => setSelectedPlatform(null)}
              className="px-2 py-0.5 rounded-full bg-white text-black font-black text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <span>{selectedPlatform.toUpperCase()}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 3-Column Poster Grid */}
      <div className="px-3 pt-1">
        {filteredItems.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10">
            Aucun titre trouvé pour cette sélection.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              {filteredItems.slice(0, visibleCount).map((item) => {
                const badgePid =
                  selectedPlatform ||
                  item.platform ||
                  (Array.isArray(item.platforms) ? item.platforms[0] : undefined);
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectMedia(item)}
                    className="cursor-pointer group active:scale-95 transition-transform"
                  >
                    <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#101622] border border-white/10 shadow-md">
                      <img
                        src={item.poster}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {badgePid && (
                        <PlatformMiniBadge
                          platformId={badgePid}
                          className="absolute top-1.5 left-1.5 z-10 pointer-events-none"
                        />
                      )}
                      <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 text-[8px] font-black text-white uppercase">
                        {item.type === 'series' ? 'TV' : 'FILM'}
                      </div>
                      <div className="absolute bottom-1.5 left-1.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-amber-300">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        <span>
                          {typeof (item as any).imdbRating === 'number'
                            ? (item as any).imdbRating.toFixed(1)
                            : typeof item.rating === 'number'
                              ? item.rating.toFixed(1)
                              : '8.4'}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] font-bold text-white line-clamp-1 mt-1 leading-tight">
                      {item.title}
                    </p>
                    <p className="text-[9.5px] text-slate-400 line-clamp-1 leading-tight">
                      {item.genres?.find((g) => g && !/^(vf|vostfr|hd|4k|streaming)$/i.test(g.trim())) ||
                        (item.category === 'anime' ? 'Animé' : 'Série')}
                    </p>
                  </div>
                );
              })}
            </div>
            {filteredItems.length > visibleCount && (
              <div className="flex justify-center pt-4 pb-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 48)}
                  className="px-5 py-2 rounded-full bg-white text-black font-black text-xs cursor-pointer active:scale-95 transition-transform"
                >
                  Voir plus ({filteredItems.length - visibleCount} restants)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
