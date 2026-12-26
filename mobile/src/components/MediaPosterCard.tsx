import React from 'react';
import { MediaItem } from '../types';
import { PlatformMiniBadge } from './PlatformLogoStrip';
import { optimizeImageUrl } from '../utils/imageOptim';

interface MediaPosterCardProps {
  item: MediaItem;
  onClick: (item: MediaItem) => void;
}

export const MediaPosterCard: React.FC<MediaPosterCardProps> = React.memo(({ item, onClick }) => {
  // Determine Audio Track: VF or VOSTFR
  const isVostfr = (() => {
    const orig = (item.originalTitle || '').toLowerCase();
    const tit = (item.title || '').toLowerCase();
    const g = (item.genres || []).map((x) => x.toLowerCase());
    return (
      item.badge === 'VOSTFR' ||
      g.includes('vostfr') ||
      (orig && orig !== tit && !g.includes('français') && (orig.includes('the ') || orig.includes('love') || orig.includes('blade') || orig.includes('dune')))
    );
  })();

  const audioBadge = isVostfr ? 'VOSTFR' : 'VF';

  // Majorité absolue en 4K en or (pour pousser vers l'abonnement VIP)
  // Seules quelques vidéos spécifiques restent en HD
  const isHdOnly = item.id.includes('10124') || item.title?.toLowerCase().includes('conan');
  const is4K = !isHdOnly;

  return (
    <div
      onClick={() => onClick(item)}
      className="group relative flex flex-col flex-shrink-0 w-[114px] sm:w-[126px] cursor-pointer select-none transition-transform duration-200 active:scale-95 border-none"
    >
      {/* Poster Image Container: BORDERLESS, SQUARED/CLEAN CORNERS */}
      <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#0d121c] shadow-lg border-none">
        <img
          src={optimizeImageUrl(item.poster, 'poster')}
          alt={item.title}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 border-none"
          loading="lazy"
          decoding="async"
        />

        {/* Top Badges Overlay (NO BORDER ON CONTAINER) */}
        <div className="absolute top-1.5 inset-x-1.5 flex items-center justify-between pointer-events-none z-10">
          {/* Quality Badge: 4K en Or (majorité) ou HD */}
          {is4K ? (
            <span className="px-1.5 py-0.5 rounded bg-black/75 border border-amber-400 text-amber-300 font-black text-[9px] shadow-md shadow-amber-500/20 tracking-wider">
              4K
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-black/75 border border-cyan-400/60 text-cyan-300 font-extrabold text-[8.5px] shadow-sm">
              HD
            </span>
          )}

          {/* Audio Badge en haut à droite : VF • VOSTFR ou VOSTFR */}
          <span className="px-1.5 py-0.5 rounded bg-black/85 border border-white/20 text-white font-black text-[8px] shadow-md backdrop-blur-xs">
            {audioBadge === 'VOSTFR' ? 'VOSTFR' : 'VF • VOSTFR'}
          </span>
        </div>

        {/* Mini Badge Plateforme en bas à gauche */}
        {item.platform && (
          <PlatformMiniBadge
            platformId={item.platform}
            className="absolute bottom-1.5 left-1.5 z-10 pointer-events-none"
          />
        )}
      </div>

      {/* Title & Category Below Poster (Release year hidden) */}
      <div className="mt-1.5 px-0.5 space-y-0.5">
        <h4 className="text-[11px] font-semibold text-slate-100 line-clamp-1 group-hover:text-cyan-400 transition-colors">
          {item.title}
        </h4>
        <p className="text-[9.5px] font-medium text-slate-400 line-clamp-1">
          {item.genres?.find((g) => g && !/^(vf|vostfr|hd|4k|streaming)$/i.test(g.trim())) ||
            (item.category === 'anime' ? 'Animé' : item.type === 'series' ? 'Série' : 'Film')}
        </p>
      </div>
    </div>
  );
});

MediaPosterCard.displayName = 'MediaPosterCard';
