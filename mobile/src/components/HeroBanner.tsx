import React, { useState, useEffect } from 'react';
import { MediaItem } from '../types';
import { Play, Tv, Search, Bell, Menu, ExternalLink, Cast } from 'lucide-react';
import { optimizeImageUrl } from '../utils/imageOptim';

interface HeroBannerProps {
  items: MediaItem[];
  onPlay: (item: MediaItem) => void;
  onOpenDetail: (item: MediaItem) => void;
  isVip?: boolean;
  adConfig?: any;
  pageKey?: 'home' | 'movies' | 'series' | 'animes';
}

export interface AppHeaderProps {
  onOpenAccount: () => void;
  onOpenSearch: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  items,
  onPlay,
  onOpenDetail,
  isVip = false,
  adConfig,
  pageKey = 'home',
}) => {
  const [activeIdx, setActiveIdx] = useState<number>(0);

  // Interleave active sponsored slider ads (only if configured in Back-Office & user is not VIP)
  const baseFeatured = items.slice(0, 6);
  const matchingSliderAds = (!isVip && adConfig?.enabled && Array.isArray(adConfig?.sliderAds))
    ? adConfig.sliderAds.filter(
        (ad: any) =>
          ad &&
          ad.enabled &&
          ad.imageUrl &&
          String(ad.imageUrl).trim() &&
          (!ad.pages || ad.pages === 'all' || ad.pages === pageKey)
      )
    : [];

  const featured: Array<MediaItem & { __isSponsoredAd?: boolean; __targetUrl?: string; __ctaText?: string; __subtitle?: string }> = [];
  if (matchingSliderAds.length === 0) {
    featured.push(...baseFeatured);
  } else {
    let adCursor = 0;
    baseFeatured.forEach((m, idx) => {
      featured.push(m);
      // Alternate a sponsored banner after slide 1, slide 3, slide 5...
      if ((idx === 0 || idx === 2 || idx === 4) && adCursor < matchingSliderAds.length) {
        const ad = matchingSliderAds[adCursor++];
        featured.push({
          id: `ad-slide-${ad.id}`,
          title: ad.title || 'Annonce Partenaire',
          originalTitle: ad.title || 'Annonce Partenaire',
          type: 'movie',
          year: new Date().getFullYear(),
          quality: 'Sponsorisé',
          rating: 10,
          matchRate: 100,
          duration: ad.ctaText || 'Découvrir',
          ageLimit: '',
          synopsis: ad.subtitle || '',
          genres: ['Sponsorisé'],
          poster: ad.imageUrl,
          backdrop: ad.imageUrl,
          servers: [],
          __isSponsoredAd: true,
          __targetUrl: ad.targetUrl || '',
          __ctaText: ad.ctaText || 'Découvrir',
          __subtitle: ad.subtitle || '',
        });
      }
    });
  }

  // Keep activeIdx in bounds when slides change
  useEffect(() => {
    if (activeIdx >= featured.length && featured.length > 0) {
      setActiveIdx(0);
    }
  }, [featured.length, activeIdx]);

  // Auto-slide every 3.5 seconds
  useEffect(() => {
    if (featured.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % featured.length);
    }, 3500);
    return () => clearInterval(interval);
  }, [featured.length]);

  const openSponsoredUrl = (url?: string) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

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
      {/* 1. VISUEL HERO NET & LUMINEUX (Cliquable si bannière sponsorisée) */}
      <img
        key={currentItem.id}
        src={(currentItem as any).__isSponsoredAd ? (currentItem.backdrop || currentItem.poster) : optimizeImageUrl(currentItem.backdrop || currentItem.poster, 'hero')}
        alt={currentItem.title}
        decoding="async"
        onClick={() => {
          if ((currentItem as any).__isSponsoredAd) {
            openSponsoredUrl((currentItem as any).__targetUrl);
          }
        }}
        className={`w-full h-full object-cover object-center transition-all duration-700 transform scale-100 border-none ${(currentItem as any).__isSponsoredAd ? 'cursor-pointer' : ''}`}
      />

      {/* GRADIENTS TRÈS DISCRETS EN HAUT ET EN BAS (LE CENTRE RESTE PARFAITEMENT DÉGAGÉ) */}
      <div className="absolute top-0 inset-x-0 h-16 bg-gradient-to-b from-black/70 via-black/10 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-black via-black/35 to-transparent pointer-events-none" />

      {/* 4. TITRE STYLISÉ DU FILM OU BADGE + CTA SPONSORISÉ */}
      {(currentItem as any).__isSponsoredAd ? (
        <div
          onClick={() => openSponsoredUrl((currentItem as any).__targetUrl)}
          className="absolute top-[74px] sm:top-[80px] right-3 max-w-[230px] text-right z-10 cursor-pointer flex flex-col items-end gap-1.5"
        >
          <span className="px-2 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black uppercase tracking-wider shadow">
            Sponsorisé
          </span>
          <h2 className="text-base sm:text-lg font-black tracking-wide text-white drop-shadow-[0_3px_12px_rgba(0,0,0,1)] line-clamp-1 leading-tight">
            {heroTitle}
          </h2>
          {(currentItem as any).__targetUrl && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-400 text-black text-[10px] font-black shadow-lg">
              <span>{(currentItem as any).__ctaText || 'Découvrir'}</span>
              <ExternalLink className="w-3 h-3" />
            </span>
          )}
        </div>
      ) : (
        <div className="absolute top-[75px] sm:top-[80px] right-3 max-w-[190px] text-right pointer-events-none z-10">
          <h2 className="text-lg sm:text-xl font-black italic tracking-wider text-white uppercase drop-shadow-[0_3px_12px_rgba(0,0,0,1)] line-clamp-1 leading-none">
            {heroTitle}
          </h2>
        </div>
      )}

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
                  if ((item as any).__isSponsoredAd) {
                    openSponsoredUrl((item as any).__targetUrl);
                  } else {
                    onOpenDetail(item);
                  }
                }}
                className={`flex items-center gap-2 py-1.5 px-2 rounded-xl cursor-pointer flex-shrink-0 transition-all border ${
                  isSelected
                    ? 'w-[200px] sm:w-[215px] bg-black/55 border-white/25 shadow-xl backdrop-blur-md'
                    : 'w-[145px] bg-black/30 border-white/10 opacity-75 backdrop-blur-sm'
                }`}
              >
                {/* Miniature très compacte */}
                <div className="w-7 h-9 rounded-md overflow-hidden flex-shrink-0 bg-slate-900 shadow">
                  <img
                    src={optimizeImageUrl(item.poster, 'thumb')}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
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

// En-tête applicatif STATIQUE (sticky) : menu + recherche + notifications toujours accessibles au scroll.
export const AppHeader: React.FC<AppHeaderProps> = ({
  onOpenAccount,
  onOpenSearch,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  searchQuery,
  onSearchChange,
}) => (
  <div className="sticky top-0 z-40 px-2.5 pt-2.5 pb-2 bg-black/90 backdrop-blur-md border-b border-white/10">
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenAccount}
          className="p-1.5 rounded-lg text-white hover:bg-white/10 active:scale-95 transition-transform cursor-pointer"
          aria-label="Ouvrir le menu"
          title="Menu Koda"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-1.5 select-none">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-rose-500 via-amber-500 to-cyan-400 flex items-center justify-center shadow-md">
            <span className="text-white text-[11px] font-black leading-none">K</span>
          </div>
          <span className="text-sm font-black text-white tracking-tight">
            Ko<span className="text-rose-400">da</span>
          </span>
        </div>
      </div>

      <div className="flex-1 flex items-center bg-[#141a26] backdrop-blur-sm rounded-lg px-2.5 py-1.5 border border-white/25 transition-all focus-within:border-white/55 min-w-0">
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

      {/* Bouton Cast TV visible en permanence dans l'en-tête */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent('koda:open-cast'))}
        className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 active:scale-95 transition-all border border-emerald-500/35 shrink-0 cursor-pointer"
        title="Caster sur votre TV"
        aria-label="Caster sur votre TV"
      >
        <Cast className="w-4 h-4" />
      </button>

      {onOpenNotifications && (
        <button
          onClick={onOpenNotifications}
          className="relative p-1.5 rounded-lg bg-black/55 backdrop-blur-sm text-white hover:bg-black/75 active:scale-95 transition-all border border-white/20 shrink-0"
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
    </div>
  </div>
);
