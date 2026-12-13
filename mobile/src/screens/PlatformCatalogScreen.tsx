import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, X, Star, Film } from 'lucide-react';
import { MediaItem } from '../types';
import { PlatformLogoBadge, PlatformLogoStrip, STREAMING_PLATFORMS } from '../components/PlatformLogoStrip';

interface PlatformCatalogScreenProps {
  platformId: string;
  catalog: MediaItem[];
  onBack: () => void;
  onSelectPlatform: (platformId: string) => void;
  onSelectMedia: (item: MediaItem) => void;
}

export const PlatformCatalogScreen: React.FC<PlatformCatalogScreenProps> = ({
  platformId,
  catalog,
  onBack,
  onSelectPlatform,
  onSelectMedia,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'series'>('all');
  const [query, setQuery] = useState<string>('');

  const platformMeta = useMemo(
    () => STREAMING_PLATFORMS.find((p) => p.id === platformId) || { id: platformId, label: platformId },
    [platformId]
  );

  const items = useMemo(() => {
    const cleanQ = query.trim().toLowerCase();
    return catalog.filter((item) => {
      const isShort =
        item.category === 'drama-short' ||
        Boolean((item as any).isShortDrama) ||
        item.type === ('short-drama' as any);
      if (isShort) return false;

      const plats = Array.isArray(item.platforms) ? item.platforms : [];
      const matchesPlatform = item.platform === platformId || plats.includes(platformId);
      if (!matchesPlatform) return false;

      if (typeFilter === 'movie' && item.type !== 'movie') return false;
      if (typeFilter === 'series' && item.type !== 'series') return false;

      if (cleanQ) {
        const hay = `${item.title || ''} ${(item as any).originalTitle || ''} ${(item.genres || []).join(' ')}`.toLowerCase();
        if (!hay.includes(cleanQ)) return false;
      }
      return true;
    });
  }, [catalog, platformId, typeFilter, query]);

  return (
    <div className="w-full min-h-screen pb-24 max-w-md mx-auto bg-black text-white select-none">
      {/* Top sticky bar */}
      <div className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 active:scale-95 transition-transform"
            aria-label="Retour"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="bg-white rounded-xl h-9 px-3.5 flex items-center justify-center shadow-md">
            <PlatformLogoBadge platformId={platformMeta.id} compact />
          </div>

          <span className="text-[11px] font-bold text-slate-300 shrink-0">
            {items.length} titre{items.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* Horizontal switchable platform logos */}
        <PlatformLogoStrip
          onSelectPlatform={onSelectPlatform}
          activePlatformId={platformId}
        />

        {/* Type filter pills + search */}
        <div className="px-3.5 pb-2.5 space-y-2">
          <div className="flex items-center gap-2">
            {[
              { id: 'all', label: 'Tout' },
              { id: 'movie', label: 'Films' },
              { id: 'series', label: 'Séries TV' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id as 'all' | 'movie' | 'series')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                  typeFilter === t.id
                    ? 'bg-emerald-400 text-black'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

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
      </div>

      {/* 3-Column Poster Grid (Capture 1 layout) */}
      <div className="px-3.5 pt-3">
        {items.length === 0 ? (
          <div className="py-16 px-4 text-center rounded-2xl bg-[#10141f] border border-white/10 space-y-2">
            <Film className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-xs font-bold text-slate-300">
              Aucun titre {platformMeta.label} trouvé pour ce filtre.
            </p>
            <p className="text-[11px] text-slate-400">
              Lancez la synchronisation des plateformes ou importez des titres {platformMeta.label} depuis le Back-Office.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            {items.map((item) => (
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
                  <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 border border-white/15 text-[8px] font-black text-white uppercase">
                    {item.type === 'series' ? 'TV' : 'FILM'}
                  </div>
                  <div className="absolute bottom-1.5 left-1.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-amber-300">
                    <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                    <span>{typeof item.rating === 'number' ? item.rating.toFixed(1) : '8.8'}</span>
                  </div>
                </div>
                <p className="text-[11px] font-bold text-white line-clamp-1 mt-1 leading-tight">
                  {item.title}
                </p>
                <p className="text-[9.5px] text-slate-400 leading-tight">
                  {item.year || '2025'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
