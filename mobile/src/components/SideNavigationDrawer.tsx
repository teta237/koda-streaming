import React from 'react';
import {
  Clapperboard,
  Tv,
  Radio,
  Layers,
  Sparkles,
  Flame,
  User,
  Crown,
  Download,
  History,
  Heart,
  Bell,
  Settings,
} from 'lucide-react';
import { AuthUser } from './AccountDrawer';
import { AppLanguage } from '../services/userSettings';
import { tr } from '../services/i18n';

interface SideNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isVip: boolean;
  authUser: AuthUser | null;
  downloadsCount: number;
  favoritesCount: number;
  unreadNotificationsCount: number;
  adultZoneEnabled: boolean;
  liveTvEnabled?: boolean;
  liveTvStatus?: 'coming_soon' | 'live';
  commercializationEnabled?: boolean;
  lang?: AppLanguage;
  onNavigateTab: (tab: 'home' | 'movies' | 'tvshows' | 'tv' | 'animes' | 'livetv' | 'shorts' | 'downloads' | 'vip' | 'mylist' | 'settings') => void;
  onOpenAnimes: () => void;
  onOpenLiveTv?: () => void;
  onOpenAdultZone: () => void;
  onOpenProfile: () => void;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
}

export const SideNavigationDrawer: React.FC<SideNavigationDrawerProps> = ({
  isOpen,
  onClose,
  isVip,
  authUser,
  downloadsCount,
  favoritesCount,
  unreadNotificationsCount,
  adultZoneEnabled,
  liveTvEnabled = true,
  liveTvStatus = 'coming_soon',
  commercializationEnabled = true,
  lang = 'fr',
  onNavigateTab,
  onOpenAnimes,
  onOpenLiveTv,
  onOpenAdultZone,
  onOpenProfile,
  onOpenNotifications,
  onOpenSettings,
}) => {
  if (!isOpen) return null;

  const rowClass =
    'w-full flex items-center justify-between px-5 py-3 text-left text-[13.5px] font-semibold text-white/95 hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer';

  return (
    <div className="fixed inset-0 z-[90] flex select-none">
      {/* Semi-transparent right backdrop so posters underneath remain softly visible */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/35 transition-opacity"
      />

      {/* Translucent Black Far-Left Drawer */}
      <aside className="relative z-10 w-[74%] max-w-[295px] h-full bg-black/88 backdrop-blur-md text-white border-r border-white/10 overflow-y-auto no-scrollbar shadow-2xl flex flex-col pt-[max(1.75rem,env(safe-area-inset-top))] pb-4">
        {/* Top Main Sections */}
        <div className="pb-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              onNavigateTab('movies');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Clapperboard className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.movies', lang)}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigateTab('tvshows');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Tv className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.tvshows', lang)}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigateTab('tv');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Layers className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.series', lang)}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenAnimes();
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Sparkles className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.animes', lang)}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigateTab('shorts');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Flame className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.drama', lang)}</span>
            </div>
          </button>

          {liveTvEnabled && (
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenLiveTv) onOpenLiveTv();
                else onNavigateTab('livetv');
              }}
              className={rowClass}
            >
              <div className="flex items-center gap-4">
                <Radio className="w-[18px] h-[18px] text-emerald-400 stroke-[1.75]" />
                <span>{tr('drawer.livetv', lang)}</span>
              </div>
              <span
                className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                  liveTvStatus === 'live'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/35'
                }`}
              >
                {liveTvStatus === 'live' ? 'LIVE' : lang === 'en' ? 'Soon' : 'Bientôt'}
              </span>
            </button>
          )}

          {adultZoneEnabled && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdultZone();
              }}
              className={rowClass}
            >
              <div className="flex items-center gap-4">
                <span className="w-[18px] h-[18px] rounded-[4px] border border-slate-300 flex items-center justify-center text-[10px] font-black text-slate-200 leading-none">
                  E
                </span>
                <span>{tr('drawer.adult', lang)}</span>
              </div>
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                18+
              </span>
            </button>
          )}
        </div>

        {/* Section: moi / me */}
        <div className="pt-2.5 pb-2 border-b border-white/10">
          <div className="px-5 pb-1.5 text-[11px] font-semibold text-slate-400">
            {tr('drawer.me', lang)}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-[18px] h-[18px] rounded-full bg-slate-300 text-black flex items-center justify-center shrink-0">
                <User className="w-3 h-3 stroke-[2.2]" />
              </div>
              <span className="truncate">
                {authUser ? authUser.username : tr('drawer.loginProfile', lang)}
              </span>
            </div>
            {isVip && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-black shrink-0">
                VIP
              </span>
            )}
          </button>

          {commercializationEnabled && (
          <button
            type="button"
            onClick={() => {
              onNavigateTab('vip');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Crown className="w-[18px] h-[18px] text-amber-300 stroke-[1.75]" />
              <span>{tr('drawer.vip', lang)}</span>
            </div>
          </button>
          )}

          <button
            type="button"
            onClick={() => {
              onNavigateTab('downloads');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Download className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.downloads', lang)}</span>
            </div>
            {downloadsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-black text-[10px] font-black">
                {downloadsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigateTab('mylist');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <History className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.history', lang)}</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigateTab('mylist');
              onClose();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Heart className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.favorites', lang)}</span>
            </div>
            {favoritesCount > 0 && (
              <span className="text-[11px] font-bold text-slate-400">{favoritesCount}</span>
            )}
          </button>
        </div>

        {/* Section: divers / more */}
        <div className="pt-2.5 pb-4">
          <div className="px-5 pb-1.5 text-[11px] font-semibold text-slate-400">
            {tr('drawer.misc', lang)}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenNotifications();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Bell className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.notifications', lang)}</span>
            </div>
            {unreadNotificationsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Settings className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>{tr('drawer.settings', lang)}</span>
            </div>
          </button>
        </div>
      </aside>
    </div>
  );
};
