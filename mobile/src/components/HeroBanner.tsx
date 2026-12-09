import React, { useState, useEffect } from 'react';
import { MediaItem } from '../types';
import { Play, Tv, Search, User, Bell } from 'lucide-react';

interface HeroBannerProps {
  items: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onOpenDetail: (item: MediaItem) => void;
  onOpenVip: () => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isVip: boolean;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  items,
  onPlay,
  onOpenDetail,
  onOpenVip,
  onOpenSearch,
  onOpenAccount,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  searchQuery,
  onSearchChange,
  isVip,
}) => {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const featured = items.slice(0, 6);

  // Auto-slide every 3 seconds
  useEffect(() => {
    if (featured.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % featured.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [featured.length]);

  const defaultPlaceholder: MediaItem = {
    id: 'placeholder-hero',
    title: 'Koda',
    originalTitle: 'Koda Streaming',
    type: 'movie',
    year: 2026,
    quality: '4K ULTRA HD',
    rating: 9.9,
    matchRate: 100,
    duration: 'Illimité',
    ageLimit: 'Tous publics',
    synopsis: 'Prêt pour la synchronisation. Ajoutez vos films et séries depuis le back-office.',
    genres: ['Films', 'Séries', 'Animés', '4K'],
    poster: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&auto=format&fit=crop&q=80',
    backdrop: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1600&auto=format&fit=crop&q=80',
    servers: []
  };

  const currentItem = featured[activeIdx] || items[0] || defaultPlaceholder;

  // Short clean title for the hero logo
  const heroTitle = (currentItem.title || '')
    .split(':')[0]
    .replace(' - ', ' ')
    .trim();

  return (
    // HAUTEUR RÉDUITE DE 15% SUPPLÉMENTAIRE : h-[285px] sm:h-[305px] (Format cinéma équilibré)
    <div className="relative w-full h-[285px] sm:h-[305px] overflow-hidden bg-black select-none border-none">
      {/* 1. VISUEL HERO NET & LUMINEUX */}
      <img
        key={currentItem.id}
        src={currentItem.backdrop || currentItem.poster}
        alt={currentItem.title}
        className="w-full h-full object-cover object-center transition-all duration-700 transform scale-100 border-none"
      />

      {/* GRADIENTS TRÈS DISCRETS EN HAUT ET EN BAS (LE CENTRE RESTE PARFAITEMENT DÉGAGÉ) */}
      <div className="absolute top-0 inset-x-0 h-16 bg-gradient-to-b from-black/70 via-black/10 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-black via-black/35 to-transparent pointer-events-none" />

      {/* 2. EN-TÊTE UNIFIÉ STYLE DRAMA : LOGO À GAUCHE + RECHERCHE RECTANGULAIRE AU MILIEU + PROFIL/VIP À DROITE */}
      <div className="absolute top-0 inset-x-0 z-20 px-3 pt-2.5 pb-2 bg-gradient-to-b from-black/85 via-black/55 to-transparent">
        <div className="flex items-center justify-between gap-2">
          {/* Logo Koda à gauche */}
          <div
            onClick={onOpenAccount}
            className="flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform shrink-0"
            title="Koda"
          >
            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-rose-500 via-amber-500 to-cyan-400 flex items-center justify-center shadow-md">
              <span className="text-white text-xs font-black leading-none">K</span>
            </div>
            <span className="text-sm font-black text-white tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              Ko<span className="text-rose-400">da</span>
            </span>
          </div>

          {/* Barre de recherche rectangulaire au milieu */}
          <div className="flex-1 flex items-center bg-black/45 backdrop-blur-sm rounded-lg px-2.5 py-1.5 border border-white/25 transition-all focus-within:border-white/55 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-200 mr-1.5 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onClick={onOpenSearch}
              placeholder="Rechercher films, séries..."
              className="bg-transparent text-[11px] text-white placeholder-slate-300/80 focus:outline-none w-full font-medium min-w-0"
            />
          </div>

          {/* Cloche Notifications + Bouton Profil / VIP à l'extrême droite */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenNotifications && (
              <button
                onClick={onOpenNotifications}
                className="relative p-1.5 rounded-lg bg-black/55 backdrop-blur-sm text-white hover:bg-black/75 active:scale-95 transition-all border border-white/20"
                title="Notifications"
              >
                <Bell className="w-4 h-4 text-slate-200" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={onOpenAccount}
              className={`relative p-1.5 rounded-lg backdrop-blur-sm active:scale-95 transition-all border shrink-0 ${
                isVip
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/60 shadow-md shadow-amber-500/20'
                  : 'bg-black/55 text-white border-white/20 hover:bg-black/75'
              }`}
              title={isVip ? 'Profil VIP' : 'Profil & Abonnement VIP'}
            >
              <User className={`w-4 h-4 ${isVip ? 'text-amber-300' : 'text-slate-200'}`} />
              {isVip && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-black" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 4. TITRE STYLISÉ DU FILM (COMPACT ET BIEN POSITIONNÉ À DROITE) */}
      <div className="absolute top-[75px] sm:top-[80px] right-3 max-w-[190px] text-right pointer-events-none z-10">
        <h2 className="text-lg sm:text-xl font-black italic tracking-wider text-white uppercase drop-shadow-[0_3px_12px_rgba(0,0,0,1)] line-clamp-1 leading-none">
          {heroTitle}
        </h2>
      </div>

      {/* 5. TROIS BLOCS SLIDERS DU BAS ULTRA FINS (HAUTEUR RÉDUITE, DISCRETS) */}
      <div className="absolute bottom-1.5 inset-x-0 px-2.5 z-10">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {featured.map((item, idx) => {
            const isSelected = idx === activeIdx;
            const itemShortTitle = item.title.split(':')[0].trim();
            const genre = item.genres?.[0] || 'Drame';

            return (
              <div
                key={item.id}
                onClick={() => {
                  setActiveIdx(idx);
                  onOpenDetail(item);
                }}
                className={`flex items-center gap-2 py-1.5 px-2 rounded-xl cursor-pointer flex-shrink-0 transition-all border ${
                  isSelected
                    ? 'w-[200px] sm:w-[215px] bg-black/55 border-white/25 shadow-xl backdrop-blur-md'
                    : 'w-[145px] bg-black/30 border-white/10 opacity-75 backdrop-blur-sm'
                }`}
              >
                {/* Miniature très compacte */}
                <div className="w-7 h-9 rounded-md overflow-hidden flex-shrink-0 bg-slate-900 shadow">
                  <img src={item.poster} alt={item.title} className="w-full h-full object-cover" />
                </div>

                {/* Titre & Sous-titre avec icône TV */}
                <div className="min-w-0 flex-1">
                  <h3 className="text-[10px] font-bold text-white truncate drop-shadow">
                    {itemShortTitle}
                  </h3>
                  <div className="flex items-center gap-1 text-[8px] text-white/80 mt-0.5 truncate">
                    <Tv className="w-2 h-2 text-white/60 flex-shrink-0" />
                    <span className="text-white/70">2026</span>
                    <span className="truncate text-white/70">{genre}</span>
                  </div>
                </div>

                {/* Bouton de lecture circulaire vert émeraude */}
                {isSelected && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlay(item);
                    }}
                    className="w-6 h-6 rounded-full bg-[#10b981] hover:bg-[#059669] text-black flex items-center justify-center shadow-lg shadow-emerald-500/40 active:scale-90 transition-transform flex-shrink-0 border-none ml-auto"
                    title="Lancer la lecture"
                  >
                    <Play className="w-3 h-3 fill-current ml-0.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
