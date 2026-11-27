import React from 'react';
import { CategoryInfo } from '../types';
import { Waves, Zap, Activity, Flame, Compass, Calendar, Wind, Award } from 'lucide-react';

interface CategoryChipsProps {
  categories: CategoryInfo[];
  selectedId: string;
  onSelect: (id: string) => void;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  all: <Waves className="w-3.5 h-3.5" />,
  crawl: <Zap className="w-3.5 h-3.5 text-cyan-400" />,
  brasse: <Activity className="w-3.5 h-3.5 text-blue-400" />,
  papillon: <Flame className="w-3.5 h-3.5 text-orange-400" />,
  dos: <Compass className="w-3.5 h-3.5 text-indigo-400" />,
  programmes: <Calendar className="w-3.5 h-3.5 text-emerald-400" />,
  respiration: <Wind className="w-3.5 h-3.5 text-teal-400" />,
  debutant: <Award className="w-3.5 h-3.5 text-amber-400" />,
};

export const CategoryChips: React.FC<CategoryChipsProps> = ({
  categories,
  selectedId,
  onSelect,
}) => {
  return (
    <div className="w-full overflow-x-auto no-scrollbar py-2.5 px-4">
      <div className="flex items-center gap-2 max-w-md mx-auto">
        {categories.map((cat) => {
          const isActive = cat.id === selectedId;
          return (
            <button
              key={cat.id}
              onClick={() => onSelect(cat.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/25 scale-105 border border-cyan-400/50'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5'
              }`}
            >
              {ICON_MAP[cat.id] || <Waves className="w-3.5 h-3.5" />}
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
