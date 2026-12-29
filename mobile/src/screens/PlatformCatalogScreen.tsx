import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, X, Star, Film } from 'lucide-react';
import { MediaItem } from '../types';
import { PlatformLogoBadge, PlatformMiniBadge, STREAMING_PLATFORMS } from '../components/PlatformLogoStrip';

interface PlatformCatalogScreenProps {
  platformId: string;
  catalog: MediaItem[];
  onBack: () => void;
  onSelectMedia: (item: MediaItem) => void;
}

type TypeFilter = 'all' | 'movie' | 'series' | 'recent' | 'popular';

export const PlatformCatalogScreen: React.FC<PlatformCatalogScreenProps> = ({
  platformId,
  catalog,
  onBack,
  onSelectMedia,
}) => {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  const platformMeta = useMemo(
    () => STREAMING_PLATFORMS.find((p) => p.id === platformId) || { id: platformId, label: platformId },
    [platformId]
  );

  // Base platform items (excluding short dramas)
  const platformItems = useMemo(() => {
    return catalog.filter((item) => {
      const isShort =
        item.category === 'drama-short' ||
        Boolean((item as any).isShortDrama) ||
        item.type === ('short-drama' as any);
      if (isShort) return false;
      const plats = Array.isArray(item.platforms) ? item.platforms : [];
      return item.platform === platformId || plats.includes(platformId);
    });
  }, [catalog, platformId]);

  // Top genres present on this platform
  const topGenres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of platformItems) {
      for (const g of item.genres || []) {
        const clean = String(g || '').trim();
        if (clean && !/^(?:vf|vostfr|hd|4k)$/i.test(clean)) {
          counts.set(clean, (counts.get(clean) || 0) + 1);
        }
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([g]) => g);
  }, [platformItems]);

  const newestItems = useMemo(
    () =>
      [...platformItems]
        .sort((a, b) => Number(b.year || 0) - Number(a.year || 0))
        .slice(0, 12),
    [platformItems]
  );

  const popularItems = useMemo(
    () =>
      [...platformItems]
        .sort(
          (a, b) =>
            Number((b as any).imdbRating || b.rating || 0) -
            Number((a as any).imdbRating || a.rating || 0)
        )
        .slice(0, 12),
    [platformItems]
  );

  const filteredItems = useMemo(() => {
    const cleanQ = query.trim().toLowerCase();
    let list = platformItems.filter((item) => {
      if (typeFilter === 'movie' && item.type !== 'movie') return false;
      if (typeFilter === 'series' && item.type !== 'series') return false;
      if (selectedGenre !== 'all') {
        const hasGenre = (item.genres || []).some(
          (g) => String(g).toLowerCase() === selectedGenre.toLowerCase()
        );
        if (!hasGenre) return false;
      }
      if (cleanQ) {
        const hay = `${item.title || ''} ${(item as any).originalTitle || ''} ${(item.genres || []).join(' ')}`.toLowerCase();
        if (!hay.includes(cleanQ)) return false;
      }
      return true;
    });

    if (typeFilter === 'recent') {
      list = [...list].sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    } else if (typeFilter === 'popular') {
      list = [...list].sort(
        (a, b) =>
          Number((b as any).imdbRating || b.rating || 0) -
          Number((a as any).imdbRating || a.rating || 0)
      );
    }
    return list;
  }, [platformItems, typeFilter, selectedGenre, query]);

  const isDefaultOverview =
    typeFilter === 'all' && selectedGenre === 'all' && query.trim() === '' && platformItems.length >= 6;

  const renderPosterCard = (item: MediaItem, widthClass = '') => (
    <div
      key={item.id}
      onClick={() => onSelectMedia(item)}
      className={`cursor-pointer group active:scale-95 transition-transform ${widthClass}`}
    >
      <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#101622] border border-white/10 shadow-md">
        <img
          src={item.poster}
          alt={item.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <PlatformMiniBadge platformId={platformId} className="absolute top-1.5 left-1.5 z-10 pointer-events-none" />
        <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/15 text-[8px] font-black text-white uppercase">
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
          (item.category === 'anime' ? 'Animé' : item.type === 'series' ? 'Série' : 'Film')}
      </p>
    </div>
  );

  return (
    <div className="w-full min-h-screen pb-24 max-w-6xl mx-auto bg-black text-white select-none">
      {/* Top sticky bar — Koda Header + Active Platform Only (NO other platform buttons) */}
      <div className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 active:scale-95 transition-transform cursor-pointer"
            aria-label="Retour"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-black tracking-wider uppercase text-emerald-400">
              KODA
            </span>
            <div className="bg-white rounded-[9px] h-9 px-3 flex items-center justify-center shadow-md border border-white">
              <PlatformLogoBadge platformId={platformMeta.id} compact />
            </div>
          </div>

          <span className="text-[11px] font-bold text-slate-300 shrink-0">
            {filteredItems.length} titre{filteredItems.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Type + sort pills + dynamic genres + search (normal flow so sticky header stays compact) */}
      <div className="px-3.5 pt-2.5 pb-1 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Tout' },
            { id: 'recent', label: 'Nouveautés' },
            { id: 'popular', label: 'Populaires' },
            { id: 'movie', label: 'Films' },
            { id: 'series', label: 'Séries TV' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id as TypeFilter)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                typeFilter === t.id
                  ? 'bg-emerald-400 text-black'
                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {topGenres.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedGenre('all')}
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                selectedGenre === 'all'
                  ? 'border-white/50 bg-white/15 text-white'
                  : 'border-white/10 bg-transparent text-slate-400'
              }`}
            >
              Tous genres
            </button>
            {topGenres.map((genre) => (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(selectedGenre === genre ? 'all' : genre)}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                  selectedGenre === genre
                    ? 'border-emerald-400/70 bg-emerald-400/15 text-emerald-300'
                    : 'border-white/10 bg-transparent text-slate-400'
                }`}
              >
                {genre}
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Rechercher sur ${platformMeta.label}...`}
            className="w-full py-1.5 pl-8 pr-8 rounded-full bg-[#161c28] border border-white/10 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Shelves & 3-Column Poster Grid */}
      <div className="px-3.5 pt-3 space-y-5">
        {filteredItems.length === 0 ? (
          <div className="py-16 px-4 text-center rounded-2xl bg-[#10141f] border border-white/10 space-y-2">
            <Film className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-xs font-bold text-slate-300">
              Aucun titre {platformMeta.label} trouvé pour ce filtre.
            </p>
            <p className="text-[11px] text-slate-400">
              Essayez un autre filtre ou synchronisez le catalogue depuis le Back-Office.
            </p>
          </div>
        ) : (
          <>
            {isDefaultOverview && (
              <>
                <div>
                  <h2 className="text-[13px] font-extrabold text-white tracking-tight mb-2">
                    Nouvelles sorties {platformMeta.label}
                  </h2>
                  <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                    {newestItems.map((it) => renderPosterCard(it, 'w-[112px] shrink-0'))}
                  </div>
                </div>

                <div>
                  <h2 className="text-[13px] font-extrabold text-white tracking-tight mb-2">
                    Les plus populaires
                  </h2>
                  <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                    {popularItems.map((it) => renderPosterCard(it, 'w-[112px] shrink-0'))}
                  </div>
                </div>
              </>
            )}

            <div>
              {isDefaultOverview && (
                <h2 className="text-[13px] font-extrabold text-white tracking-tight mb-2.5">
                  Tout le catalogue {platformMeta.label}
                </h2>
              )}
              <div className="grid grid-cols-3 gap-2.5">
                {filteredItems.map((item) => renderPosterCard(item))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
