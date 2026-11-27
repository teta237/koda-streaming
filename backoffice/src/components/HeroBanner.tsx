import React, { useState } from 'react';
import { Play, Info, Plus, Check, Volume2, VolumeX, ShieldCheck, Star } from 'lucide-react';
import { MediaItem } from '../types/streaming';

interface HeroBannerProps {
  featuredItems: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onOpenDetail: (item: MediaItem) => void;
  onToggleMyList: (id: string) => void;
  isInMyList: (id: string) => boolean;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  featuredItems,
  onPlay,
  onOpenDetail,
  onToggleMyList,
  isInMyList,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  if (!featuredItems || featuredItems.length === 0) return null;
  const current = featuredItems[currentIndex] || featuredItems[0];
  const inList = isInMyList(current.id);

  return (
    <div className="relative w-full h-[75vh] sm:h-[82vh] lg:h-[88vh] overflow-hidden select-none">
      {/* Background Backdrop image with high fidelity cinema lighting */}
      <div className="absolute inset-0">
        <img
          src={current.backdrop}
          alt={current.title}
          className="w-full h-full object-cover object-center scale-105 transition-all duration-1000 transform"
        />
        {/* Prime & Netflix atmospheric overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c10] via-[#0b0c10]/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0b0c10] via-[#0b0c10]/80 to-transparent w-full md:w-3/4" />
        <div className="absolute inset-0 bg-radial-at-c from-transparent via-[#0b0c10]/20 to-[#0b0c10]/60 pointer-events-none" />
      </div>

      {/* Hero content */}
      <div className="relative max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-16 sm:pb-24 z-10">
        <div className="max-w-2xl space-y-3.5">
          {/* Tagline / Top 1 badge */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded bg-red-600 text-white font-bebas tracking-wider text-xs sm:text-sm flex items-center gap-1 shadow-md shadow-red-600/30">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
              N° 1 EN FRANCE
            </span>
            <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md border border-white/10 text-white text-[11px] font-bold">
              {current.quality}
            </span>
            <span className="text-emerald-400 font-bold text-xs">
              {current.matchRate}% recommandé
            </span>
            <span className="px-1.5 py-0.2 rounded border border-white/20 text-zinc-300 text-[10px]">
              {current.ageLimit}
            </span>
            <span className="text-xs text-zinc-300 font-medium">
              {current.duration}
            </span>
          </div>

          {/* Title */}
          <h1 className="font-bebas text-4xl sm:text-6xl lg:text-7xl tracking-wide text-white drop-shadow-2xl leading-[0.95]">
            {current.title}
          </h1>

          {/* Languages & Genres */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-300">
            <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded text-[10px] font-semibold">
              {(current.languages || ['VF']).join(' • ')}
            </span>
            <span>•</span>
            <span>{(current.genres || ['Action']).join(', ')}</span>
            <span>•</span>
            <span className="text-zinc-400">Source: {current.sourceSite || 'CinéStream'}</span>
          </div>

          {/* Synopsis */}
          <p className="text-xs sm:text-sm lg:text-base text-zinc-200 line-clamp-3 max-w-xl font-normal drop-shadow leading-relaxed">
            {current.synopsis}
          </p>

          {/* Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => onPlay(current)}
              className="px-6 py-2.5 sm:px-8 sm:py-3 rounded-lg bg-white hover:bg-zinc-200 text-black font-bold text-sm sm:text-base flex items-center gap-2 shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current text-black" />
              Regarder
            </button>

            <button
              onClick={() => onOpenDetail(current)}
              className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-white font-medium text-sm sm:text-base flex items-center gap-2 backdrop-blur-md border border-white/10 hover:border-white/30 transition-all cursor-pointer"
            >
              <Info className="w-5 h-5 text-zinc-300" />
              Plus d'infos
            </button>

            <button
              onClick={() => onToggleMyList(current.id)}
              className="p-2.5 sm:p-3 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-white backdrop-blur-md border border-white/10 hover:border-white/30 transition-all cursor-pointer"
              title={inList ? 'Retirer de ma liste' : 'Ajouter à ma liste'}
            >
              {inList ? <Check className="w-5 h-5 text-emerald-400" /> : <Plus className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Right side controls: Sound toggle + thumbnail selector */}
        <div className="absolute right-4 sm:right-8 bottom-16 sm:bottom-24 flex items-center gap-3">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className="p-2.5 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white backdrop-blur-md transition-colors"
            title={isMuted ? 'Activer le son d’ambiance' : 'Couper le son'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-zinc-300" /> : <Volume2 className="w-4 h-4 text-white" />}
          </button>

          {/* Quick slider switcher dots */}
          <div className="flex items-center gap-1.5 bg-black/50 px-2.5 py-1.5 rounded-full backdrop-blur-md border border-white/10">
            {featuredItems.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => setCurrentIndex(idx)}
                className={`transition-all rounded-full ${
                  idx === currentIndex
                    ? 'w-6 h-1.5 bg-red-600'
                    : 'w-1.5 h-1.5 bg-white/40 hover:bg-white'
                }`}
                title={item.title}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
