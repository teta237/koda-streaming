import React from 'react';
import { MediaItem } from '../types';
import { Star, Flame } from 'lucide-react';
import { optimizeImageUrl } from '../utils/imageOptim';

interface Top10RowProps {
  items: MediaItem[];
  onSelect: (item: MediaItem) => void;
}

export const Top10Row: React.FC<Top10RowProps> = ({ items, onSelect }) => {
  const top10List = items.slice(0, 10);
  if (top10List.length === 0) return null;

  return (
    <div className="w-full py-3 select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-4 mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-red-500 font-extrabold text-sm">TOP 10</span>
          <h3 className="text-sm font-bold text-white tracking-tight">
            des Films & Séries aujourd'hui
          </h3>
        </div>
        <span className="text-[10px] text-red-400 font-bold flex items-center gap-0.5">
          <Flame className="w-3 h-3 fill-current" />
          Tendance
        </span>
      </div>

      {/* Overlapping Numbered Posters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 pb-2">
        {top10List.map((item, index) => {
          const rank = index + 1;
          return (
            <div
              key={item.id || index}
              onClick={() => onSelect(item)}
              className="relative flex items-center flex-shrink-0 cursor-pointer active:scale-95 transition-transform"
            >
              {/* Number behind poster */}
              <div className="relative w-10 sm:w-12 flex items-center justify-center -mr-3 sm:-mr-4 z-0 pointer-events-none select-none">
                <span className="moviebox-number text-6xl sm:text-7xl font-black drop-shadow-md">
                  {rank}
                </span>
              </div>

              {/* Poster Card */}
              <div className="relative z-10 w-26 sm:w-28 aspect-[2/3] rounded-xl overflow-hidden bg-slate-900 shadow-xl border border-white/10 hover:border-red-500/50 transition-colors">
                <img
                  src={optimizeImageUrl(item.poster, 'poster')}
                  alt={item.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

                <div className="absolute top-1 left-1 flex items-center gap-0.5 px-1 py-0.5 rounded bg-black/70 text-amber-300 font-bold text-[8px] border border-amber-500/30">
                  <Star className="w-2 h-2 fill-current" />
                  {item.rating || '9.5'}
                </div>

                <div className="absolute bottom-1 inset-x-1">
                  <p className="text-[10px] font-bold text-white line-clamp-1 drop-shadow">
                    {item.title}
                  </p>
                  <p className="text-[8px] text-slate-300 truncate">
                    {item.genres?.[0] || 'Tendance'}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
