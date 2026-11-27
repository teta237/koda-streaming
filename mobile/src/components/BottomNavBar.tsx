import React from 'react';
import { Home, Film, Tv, Flame, Crown } from 'lucide-react';

export type TabType = 'home' | 'shorts' | 'movies' | 'tv' | 'vip' | 'mylist';

interface BottomNavBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  favoritesCount: number;
  isVip: boolean;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  isVip,
}) => {
  return (
    <nav className="absolute bottom-0 inset-x-0 z-40 bg-black/95 backdrop-blur-xl select-none border-none">
      <div className="w-full px-2 pt-1.5 pb-2">
        {/* 5 Icons (SANS BORDURE, 100% EN FRANÇAIS, AVEC ONGLET SHORTS DÉDIÉ) */}
        <div className="flex items-center justify-around">
          {/* Accueil */}
          <button
            onClick={() => onTabChange('home')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'home' ? 'text-emerald-400 font-extrabold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px]">Accueil</span>
          </button>

          {/* Shorts (Dramas Shorts verticaux DramaBox / DramaWave) */}
          <button
            onClick={() => onTabChange('shorts')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 relative ${
              activeTab === 'shorts' ? 'text-rose-400 font-extrabold' : 'text-slate-400 hover:text-rose-300'
            }`}
          >
            <div className="relative">
              <Flame className={`w-5 h-5 ${activeTab === 'shorts' ? 'fill-current' : ''}`} />
              <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full bg-rose-500 text-[7px] font-black text-white leading-tight">
                HOT
              </span>
            </div>
            <span className="text-[10px]">Shorts</span>
          </button>

          {/* Films */}
          <button
            onClick={() => onTabChange('movies')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'movies' ? 'text-emerald-400 font-extrabold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Film className="w-5 h-5" />
            <span className="text-[10px]">Films</span>
          </button>

          {/* Séries */}
          <button
            onClick={() => onTabChange('tv')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'tv' ? 'text-emerald-400 font-extrabold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Tv className="w-5 h-5" />
            <span className="text-[10px]">Séries</span>
          </button>

          {/* VIP */}
          <button
            onClick={() => onTabChange('vip')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'vip' ? 'text-amber-400 font-extrabold' : isVip ? 'text-amber-300' : 'text-slate-400 hover:text-amber-300'
            }`}
          >
            <Crown className={`w-5 h-5 ${isVip ? 'fill-current' : ''}`} />
            <span className="text-[10px]">VIP</span>
          </button>
        </div>

        {/* Pilule URL koda.app */}
        <div className="mt-1 flex items-center justify-center">
          <div className="px-5 py-0.5 rounded-full bg-[#1b2230] text-[10px] font-semibold text-slate-300">
            koda.app
          </div>
        </div>
      </div>
    </nav>
  );
};
