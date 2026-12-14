import React from 'react';
import { Home, Film, Tv, Flame, Download, Loader2 } from 'lucide-react';
import { AppLanguage } from '../services/userSettings';
import { tr } from '../services/i18n';

export type TabType =
  | 'home'
  | 'shorts'
  | 'movies'
  | 'tv'
  | 'tvshows'
  | 'animes'
  | 'explore'
  | 'livetv'
  | 'downloads'
  | 'vip'
  | 'mylist'
  | 'adult'
  | 'settings';

interface BottomNavBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  favoritesCount: number;
  isVip: boolean;
  activeDownloadsCount?: number;
  downloadsCount?: number;
  lang?: AppLanguage;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  activeDownloadsCount = 0,
  downloadsCount = 0,
  lang = 'fr',
}) => {
  return (
    <nav className="fixed bottom-0 inset-x-0 sm:absolute z-50 w-full max-w-[430px] mx-auto bg-black/95 backdrop-blur-xl select-none border-t border-white/10 pb-[env(safe-area-inset-bottom)]">
      <div className="w-full px-2 pt-1.5 pb-2">
        <div className="flex items-center justify-around">
          <button
            onClick={() => onTabChange('home')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'home' ? 'text-emerald-400 font-extrabold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px]">{tr('nav.home', lang)}</span>
          </button>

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
            <span className="text-[10px]">{tr('nav.drama', lang)}</span>
          </button>

          <button
            onClick={() => onTabChange('movies')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'movies' ? 'text-emerald-400 font-extrabold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Film className="w-5 h-5" />
            <span className="text-[10px]">{tr('nav.movies', lang)}</span>
          </button>

          <button
            onClick={() => onTabChange('tv')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 ${
              activeTab === 'tv' ? 'text-emerald-400 font-extrabold' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Tv className="w-5 h-5" />
            <span className="text-[10px]">{tr('nav.series', lang)}</span>
          </button>

          <button
            onClick={() => onTabChange('downloads')}
            className={`flex flex-col items-center gap-1 py-1 px-2.5 transition-colors active:scale-95 relative ${
              activeTab === 'downloads'
                ? 'text-emerald-400 font-extrabold'
                : activeDownloadsCount > 0
                ? 'text-amber-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <div className="relative">
              {activeDownloadsCount > 0 ? (
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
              ) : (
                <Download className="w-5 h-5" />
              )}
              {(activeDownloadsCount > 0 || downloadsCount > 0) && (
                <span
                  className={`absolute -top-1 -right-2 min-w-[14px] h-3.5 px-1 rounded-full text-[8px] font-black text-black flex items-center justify-center leading-none ${
                    activeDownloadsCount > 0 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                >
                  {activeDownloadsCount > 0 ? activeDownloadsCount : downloadsCount}
                </span>
              )}
            </div>
            <span className="text-[10px]">{tr('nav.downloads', lang)}</span>
          </button>
        </div>
      </div>
    </nav>
  );
};
