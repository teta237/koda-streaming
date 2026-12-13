import React from 'react';
import {
  Clapperboard,
  Tv,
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

interface SideNavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isVip: boolean;
  authUser: AuthUser | null;
  downloadsCount: number;
  favoritesCount: number;
  unreadNotificationsCount: number;
  adultZoneEnabled: boolean;
  onNavigateTab: (tab: 'home' | 'movies' | 'tvshows' | 'tv' | 'shorts' | 'downloads' | 'vip' | 'mylist') => void;
  onOpenAnimes: () => void;
  onOpenAdultZone: () => void;
  onOpenProfile: () => void;
  onOpenNotifications: () => void;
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
  onNavigateTab,
  onOpenAnimes,
  onOpenAdultZone,
  onOpenProfile,
  onOpenNotifications,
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
      <aside className="relative z-10 w-[74%] max-w-[295px] h-full bg-black/82 backdrop-blur-[3px] text-white border-r border-white/10 overflow-y-auto no-scrollbar shadow-2xl flex flex-col py-3">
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
              <span>Films</span>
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
              <span>TV Shows</span>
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
              <span>Séries</span>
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
              <span>Animés</span>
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
              <span>Drama</span>
            </div>
          </button>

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
                <span>Adult Zone</span>
              </div>
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                18+
              </span>
            </button>
          )}
        </div>

        {/* Section: moi */}
        <div className="pt-2.5 pb-2 border-b border-white/10">
          <div className="px-5 pb-1.5 text-[11px] font-semibold text-slate-400">
            moi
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
                {authUser ? authUser.username : 'Connexion / Profil'}
              </span>
            </div>
            {isVip && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-black shrink-0">
                VIP
              </span>
            )}
          </button>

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
              <span>Abonnement VIP</span>
            </div>
          </button>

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
              <span>Téléchargements</span>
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
              <span>Historique</span>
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
              <span>Favoris</span>
            </div>
            {favoritesCount > 0 && (
              <span className="text-[11px] font-bold text-slate-400">{favoritesCount}</span>
            )}
          </button>
        </div>

        {/* Section: divers */}
        <div className="pt-2.5 pb-4">
          <div className="px-5 pb-1.5 text-[11px] font-semibold text-slate-400">
            divers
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
              <span>Notifications</span>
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
              onOpenProfile();
            }}
            className={rowClass}
          >
            <div className="flex items-center gap-4">
              <Settings className="w-[18px] h-[18px] text-slate-300 stroke-[1.75]" />
              <span>Paramètres</span>
            </div>
          </button>
        </div>
      </aside>
    </div>
  );
};
