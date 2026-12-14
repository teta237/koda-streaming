import React, { useMemo } from 'react';
import { MediaItem } from '../types';
import { MediaPosterCard } from './MediaPosterCard';
import { ChevronRight } from 'lucide-react';

interface MediaRowProps {
  title: string;
  items: MediaItem[];
  onSelect: (item: MediaItem) => void;
  onSeeAll?: () => void;
}

export const MediaRow: React.FC<MediaRowProps> = React.memo(({
  title,
  items,
  onSelect,
  onSeeAll,
}) => {
  const visibleItems = useMemo(() => (items || []).slice(0, 20), [items]);
  if (visibleItems.length === 0) return null;

  return (
    <div
      className="w-full py-1.5 select-none bg-black border-none"
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 220px' }}
    >
      {/* Header with Title and "All >" (Exact MovieBox Screenshot) */}
      <div className="flex items-center justify-between px-3.5 mb-1.5">
        <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
          {title}
        </h3>

        <button
          onClick={onSeeAll}
          className="flex items-center text-xs font-semibold text-slate-400 hover:text-white transition-colors active:scale-95"
        >
          <span>All</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
        </button>
      </div>

      {/* Horizontal List of Posters */}
      <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar px-3.5 pb-1 border-none">
        {visibleItems.map((item) => (
          <MediaPosterCard
            key={item.id}
            item={item}
            onClick={onSelect}
          />
        ))}
      </div>
    </div>
  );
});

MediaRow.displayName = 'MediaRow';
