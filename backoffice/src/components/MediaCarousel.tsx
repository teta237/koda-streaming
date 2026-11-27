import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Plus, Check, Info, Star } from 'lucide-react';
import { MediaItem } from '../types/streaming';

interface MediaCarouselProps {
  title: string;
  items: MediaItem[];
  isTop10?: boolean;
  onPlay: (item: MediaItem) => void;
  onOpenDetail: (item: MediaItem) => void;
  onToggleMyList: (id: string) => void;
  isInMyList: (id: string) => boolean;
}

export const MediaCarousel: React.FC<MediaCarouselProps> = ({
  title,
  items,
  isTop10 = false,
  onPlay,
  onOpenDetail,
  onToggleMyList,
  isInMyList,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    if (!containerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = containerRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!containerRef.current) return;
    const { clientWidth } = containerRef.current;
    const scrollAmount = direction === 'left' ? -clientWidth * 0.75 : clientWidth * 0.75;
    containerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    setTimeout(checkScroll, 350);
  };

  if (!items || items.length === 0) return null;

  return (
    <div className="relative py-4 group/carousel">
      {/* Category Title */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-3 flex items-center justify-between">
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-wide flex items-center gap-2">
          {title}
          <span className="text-xs text-zinc-500 font-normal hidden sm:inline">
            ({items.length} disponibles)
          </span>
        </h2>
        <span className="text-xs text-zinc-400 hover:text-white font-medium cursor-pointer transition-colors">
          Explorer tout &gt;
        </span>
      </div>

      {/* Carousel Container */}
      <div className="relative">
        {/* Left scroll arrow */}
        <button
          onClick={() => scroll('left')}
          disabled={!canScrollLeft}
          className={`absolute left-0 top-1/2 -translate-y-1/2 z-20 h-full w-12 bg-gradient-to-r from-[#0b0c10] via-[#0b0c10]/80 to-transparent flex items-center justify-start pl-2 text-white transition-opacity duration-300 ${
            canScrollLeft ? 'opacity-0 group-hover/carousel:opacity-100' : 'hidden'
          }`}
          aria-label="Défiler à gauche"
        >
          <div className="p-2 rounded-full bg-black/70 hover:bg-black/90 border border-white/10 text-white shadow-xl">
            <ChevronLeft className="w-5 h-5" />
          </div>
        </button>

        {/* Media Items Row */}
        <div
          ref={containerRef}
          onScroll={checkScroll}
          className="flex items-center gap-3 sm:gap-4 overflow-x-auto no-scrollbar scroll-smooth px-4 sm:px-6 lg:px-8 py-2"
        >
          {items.map((item, index) => {
            const inList = isInMyList(item.id);
            return (
              <div
                key={item.id}
                className={`relative shrink-0 transition-all duration-300 group cursor-pointer ${
                  isTop10 ? 'w-44 sm:w-56' : 'w-36 sm:w-48 lg:w-52'
                }`}
              >
                {/* If Top 10: show the giant stylized number */}
                {isTop10 ? (
                  <div className="flex items-end">
                    <div className="font-bebas text-7xl sm:text-9xl leading-none text-[#1b1e2a] select-none stroke-zinc-700 -mr-4 sm:-mr-6 z-10 font-black drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
                      {index + 1}
                    </div>
                    <div className="relative flex-1 aspect-[2/3] rounded-lg overflow-hidden shadow-lg border border-white/10 group-hover:scale-105 group-hover:border-red-500/50 transition-all duration-300">
                      <img
                        src={item.poster}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      {/* Quality & Audio badge */}
                      <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
                        <span className="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-md text-[9px] font-bold text-amber-300 border border-amber-400/20">
                          {(item.languages || []).includes('VF') ? 'VF' : 'VOSTFR'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-red-600/90 text-[9px] font-bold text-white shadow">
                          {(item.quality || '').includes('4K') ? '4K' : 'HD'}
                        </span>
                      </div>

                      {/* Hover overlay actions */}
                      <div
                        onClick={() => onOpenDetail(item)}
                        className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-2.5"
                      >
                        <p className="text-white font-bold text-xs line-clamp-1">{item.title}</p>
                        <div className="flex items-center justify-between mt-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlay(item);
                            }}
                            className="p-1.5 rounded-full bg-white hover:bg-zinc-200 text-black shadow cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleMyList(item.id);
                              }}
                              className="p-1.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-white border border-white/20"
                            >
                              {inList ? <Check className="w-3 h-3 text-emerald-400" /> : <Plus className="w-3 h-3" />}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenDetail(item);
                              }}
                              className="p-1.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700 text-white border border-white/20"
                            >
                              <Info className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Standard Netflix / Prime Video Card */
                  <div
                    onClick={() => onOpenDetail(item)}
                    className="relative aspect-[2/3] rounded-lg overflow-hidden shadow-lg border border-white/5 group-hover:scale-105 group-hover:border-red-500/50 group-hover:shadow-2xl group-hover:shadow-red-950/40 transition-all duration-300"
                  >
                    <img
                      src={item.poster}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />

                    {/* Top badges */}
                    <div className="absolute top-2 right-2 flex flex-col gap-1 items-end z-10">
                      <span className="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-md text-[9px] font-bold text-amber-300 border border-amber-400/20">
                        {(item.languages || []).includes('VF') ? 'VF' : 'VOSTFR'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-md text-[9px] font-bold text-white border border-white/10">
                        {(item.quality || '').includes('4K') ? '4K UHD' : 'FHD'}
                      </span>
                    </div>

                    {/* Source badge */}
                    {item.sourceSite === 'french-stream.net' && (
                      <div className="absolute top-2 left-2 z-10">
                        <span className="px-1.5 py-0.5 rounded bg-red-600/90 text-[8px] font-bold text-white uppercase tracking-tight shadow">
                          FS Net
                        </span>
                      </div>
                    )}

                    {/* Card gradient */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-80 group-hover:opacity-100 transition-opacity" />

                    {/* Bottom Info & Quick Actions */}
                    <div className="absolute bottom-0 inset-x-0 p-2.5 sm:p-3 flex flex-col justify-end z-10">
                      <div className="text-white font-bold text-xs sm:text-sm line-clamp-1 drop-shadow">
                        {item.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-zinc-300 mt-1">
                        <span className="text-emerald-400 font-semibold">{item.matchRate}%</span>
                        <span>•</span>
                        <span>{item.year}</span>
                        <span>•</span>
                        <span className="px-1 py-0.2 rounded bg-white/10 text-[9px]">{item.ageLimit}</span>
                      </div>

                      {/* Quick action buttons on hover */}
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlay(item);
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-white hover:bg-zinc-200 text-black text-[11px] font-bold shadow"
                        >
                          <Play className="w-3 h-3 fill-current text-black" />
                          Lire
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleMyList(item.id);
                            }}
                            className="p-1 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white border border-white/20"
                            title={inList ? 'Retirer' : 'Ajouter'}
                          >
                            {inList ? <Check className="w-3 h-3 text-emerald-400" /> : <Plus className="w-3 h-3" />}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDetail(item);
                            }}
                            className="p-1 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white border border-white/20"
                            title="Détails"
                          >
                            <Info className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right scroll arrow */}
        <button
          onClick={() => scroll('right')}
          disabled={!canScrollRight}
          className={`absolute right-0 top-1/2 -translate-y-1/2 z-20 h-full w-12 bg-gradient-to-l from-[#0b0c10] via-[#0b0c10]/80 to-transparent flex items-center justify-end pr-2 text-white transition-opacity duration-300 ${
            canScrollRight ? 'opacity-0 group-hover/carousel:opacity-100' : 'hidden'
          }`}
          aria-label="Défiler à droite"
        >
          <div className="p-2 rounded-full bg-black/70 hover:bg-black/90 border border-white/10 text-white shadow-xl">
            <ChevronRight className="w-5 h-5" />
          </div>
        </button>
      </div>
    </div>
  );
};
