import React, { useEffect, useMemo, useState } from 'react';
import { MediaItem } from '../types';
import { HeroBanner, AppHeader } from '../components/HeroBanner';
import { PlatformLogoStrip, PlatformMiniBadge } from '../components/PlatformLogoStrip';
import { MediaRow } from '../components/MediaRow';
import { Play, Search, X } from 'lucide-react';
import { optimizeImageUrl } from '../utils/imageOptim';
import { getUserSettings, subscribeUserSettings } from '../services/userSettings';
import {
  isAnimeSamaItem,
  isSwimmingItem,
  isDramaShort,
  isClassicSeries,
  isClassicMovie,
} from '../utils/mediaClassification';

const isAnimeItem = isAnimeSamaItem;
const isRealSeries = isClassicSeries;
const isRealMovie = isClassicMovie;

import { AdBannerSlot } from '../components/AdBannerSlot';
import { fuzzyFilterAndRank } from '../utils/fuzzySearch';

interface HomeScreenProps {
  catalog: MediaItem[];
  history: { item: MediaItem; progressPercent: number; timestamp: number }[];
  onSelectMedia: (item: MediaItem) => void;
  onPlayDirect: (item: MediaItem) => void;
  onOpenShorts?: (item: MediaItem) => void;
  onOpenVip: () => void;
  onSelectPlatform: (platformId: string) => void;
  onSeeAllCategory: (categoryName: string) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isVip: boolean;
  adConfig?: any;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  catalog,
  history,
  onSelectMedia,
  onPlayDirect,
  onOpenShorts,
  onOpenVip,
  onSelectPlatform,
  onSeeAllCategory,
  onOpenSearch,
  onOpenAccount,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  searchQuery,
  onSearchChange,
  isVip,
  adConfig,
}) => {
  const [selectedQuickFilter, setSelectedQuickFilter] = useState<string>('all');
  const [isSearchActive, setIsSearchActive] = useState<boolean>(false);

  const trimmedQuery = searchQuery.trim();
  const isSearching = isSearchActive || trimmedQuery.length > 0;
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    return fuzzyFilterAndRank(catalog, trimmedQuery, (m) => ({
      primary: m.title || '',
      secondary: (m as any).originalTitle || '',
      tags: [...(m.genres || []), ...((m as any).cast || []), m.language || '', m.category || ''],
      body: m.synopsis || '',
    }));
  }, [catalog, trimmedQuery]);

  // Classification Helpers already hoisted at module scope for useMemo performance

  const [appLang, setAppLang] = useState<'fr' | 'en'>(() => getUserSettings().language);
  useEffect(() => subscribeUserSettings((s) => setAppLang(s.language)), []);

  // Helper pour trier en priorité VOSTFR si l'utilisateur a choisi English, ou VF si Français (défaut)
  const prioritizeByAppLang = (arr: MediaItem[]): MediaItem[] => {
    const score = (m: MediaItem) => {
      const langs = Array.isArray((m as any).languages) ? (m as any).languages.join(' ').toUpperCase() : String(m.language || m.badge || '').toUpperCase();
      const hasVost = /\b(VOSTFR|VOST|VO)\b/.test(langs);
      const hasVf = /\b(VF|FR|DOUBL)/.test(langs);
      if (appLang === 'en') return hasVost ? 2 : hasVf ? 1 : 0;
      return hasVf ? 2 : hasVost ? 1 : 0;
    };
    return [...arr].sort((a, b) => score(b) - score(a));
  };

  // 1. TENDANCES FILMS (STRICTEMENT Films réels Live-Action, AUCUNE série ni animé)
  const { trendingMovies, trendingSeries, dramaShortsList, animes, kDramas } = useMemo(() => {
    const tMovies: MediaItem[] = [];
    const tSeries: MediaItem[] = [];
    const dShorts: MediaItem[] = [];
    const animList: MediaItem[] = [];
    const kDramaList: MediaItem[] = [];
    const isKdrama = (m: MediaItem) => {
      const plat = String(m.platform || '').toLowerCase();
      const plats = (m.platforms || []).map((p) => String(p || '').toLowerCase());
      const gStr = (m.genres || []).join(' ').toLowerCase();
      return (
        plat === 'kdrama' ||
        plats.includes('kdrama') ||
        /k-?drama|cor[eé]e|korean/i.test(gStr)
      );
    };
    const isVfDubbedDrama = (m: MediaItem) => {
      const txt = `${m.language || ''} ${(m as any).languages?.join(' ') || ''} ${m.badge || ''} ${m.title || ''} ${(m.genres || []).join(' ')}`.toLowerCase();
      return /doubl|vf\s*doubl|\bvf\b|fran[cç]ais/.test(txt) && !/vostfr\s*uniquement|only\s*vost/.test(txt);
    };
    for (const m of catalog) {
      const anime = isAnimeItem(m);
      const swim = isSwimmingItem(m);
      const shortD = isDramaShort(m);
      if (shortD) dShorts.push(m);
      if (anime && !swim && !shortD) animList.push(m);
      if (!swim && !shortD && !anime && isKdrama(m)) kDramaList.push(m);
      if (isRealMovie(m)) tMovies.push(m);
      else if (isRealSeries(m)) tSeries.push(m);
    }
    // Pousser les dramas doublés en français en tout premier !
    dShorts.sort((a, b) => Number(isVfDubbedDrama(b)) - Number(isVfDubbedDrama(a)));
    return {
      trendingMovies: prioritizeByAppLang(tMovies),
      trendingSeries: prioritizeByAppLang(tSeries),
      dramaShortsList: dShorts,
      animes: prioritizeByAppLang(animList),
      kDramas: prioritizeByAppLang(kDramaList),
    };
  }, [catalog, appLang]);

  const {
    swimming,
    ultraHd,
    boxOffice,
    homeHeroItems,
    genreSections,
  } = useMemo(() => {
    const swimList: MediaItem[] = [];
    const uhdList: MediaItem[] = [];
    const boCandidates: MediaItem[] = [];
    const heroList: MediaItem[] = [];

    // 17 catégories strictes (UNIQUEMENT vrais Films & vraies Séries — JAMAIS d'animés ni de courts dramas)
    const GENRE_DEFS: Array<{ id: string; title: string; seeAllKey: string; keywords: string[] }> = [
      { id: 'horror', title: 'Horreur & Épouvante', seeAllKey: 'Horreur', keywords: ['horreur', 'épouvante', 'epouvante', 'horror', 'surnaturel', 'mystique', 'slasher', 'gore', 'terreur', 'possession', 'fantôme', 'paranormal'] },
      { id: 'scifi', title: 'Science-Fiction', seeAllKey: 'Science-Fiction', keywords: ['science-fiction', 'science fiction', 'sci-fi', 'sf', 'spatial', 'cyberpunk', 'dystopie'] },
      { id: 'action', title: 'Action', seeAllKey: 'Action', keywords: ['action', 'arts martiaux', 'combat', 'super-héros'] },
      { id: 'adventure', title: 'Aventure', seeAllKey: 'Aventure', keywords: ['aventure', 'adventure'] },
      { id: 'thriller', title: 'Thriller & Suspense', seeAllKey: 'Thriller', keywords: ['thriller', 'suspense', 'espionnage'] },
      { id: 'crime', title: 'Policier & Crime', seeAllKey: 'Policier', keywords: ['policier', 'crime', 'enquête', 'enquete', 'mafia', 'gangster'] },
      { id: 'drama', title: 'Drame', seeAllKey: 'Drame', keywords: ['drame', 'drama', 'mélodrame'] },
      { id: 'comedy', title: 'Comédie', seeAllKey: 'Comédie', keywords: ['comédie', 'comedie', 'comedy', 'humour'] },
      { id: 'fantasy', title: 'Fantastique', seeAllKey: 'Fantastique', keywords: ['fantastique', 'fantasy', 'magie', 'féerique'] },
      { id: 'romance', title: 'Romance', seeAllKey: 'Romance', keywords: ['romance', 'romantique', 'amour'] },
      { id: 'mystery', title: 'Mystère', seeAllKey: 'Mystère', keywords: ['mystère', 'mystere', 'mystery'] },
      { id: 'family', title: 'Famille & Jeunesse', seeAllKey: 'Famille', keywords: ['famille', 'familial', 'family', 'jeunesse', 'enfants'] },
      { id: 'animation', title: 'Films d\'Animation', seeAllKey: 'Animation', keywords: ['animation'] },
      { id: 'war', title: 'Guerre', seeAllKey: 'Guerre', keywords: ['guerre', 'war', 'militaire'] },
      { id: 'history', title: 'Historique & Biopic', seeAllKey: 'Historique', keywords: ['historique', 'histoire', 'history', 'biopic', 'biographie'] },
      { id: 'documentary', title: 'Documentaire', seeAllKey: 'Documentaire', keywords: ['documentaire', 'documentary'] },
      { id: 'western', title: 'Western & Musique', seeAllKey: 'Western', keywords: ['western', 'musique', 'musical', 'sport'] },
    ];

    const buckets = new Map<string, MediaItem[]>();
    for (const def of GENRE_DEFS) buckets.set(def.id, []);

    const normalizeGenre = (g: string) =>
      String(g || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    for (const m of catalog) {
      const anime = isAnimeItem(m);
      const swim = isSwimmingItem(m);
      const shortD = isDramaShort(m);
      const realMovie = isRealMovie(m);
      const realSeries = isRealSeries(m);

      if (swim) {
        swimList.push(m);
        continue;
      }
      if (shortD) continue;

      // Hero: vrais films et séries en priorité (pas d'animés mélangés si on a des films/séries)
      if ((realMovie || realSeries) && heroList.length < 6) {
        heroList.push(m);
      }

      // Films & Séries 4K Ultra HD : STRICTEMENT vrais films et vraies séries (ZÉRO animé !)
      if (realMovie || realSeries) {
        if (m.quality?.includes('4K') || (m.rating || 0) >= 8.5) {
          uhdList.push(m);
        }
      }

      // Box-Office : STRICTEMENT vrais films sortis (ZÉRO animé, ZÉRO série)
      if (realMovie) {
        boCandidates.push(m);
      }

      // Classification stricte par genre réel (UNIQUEMENT sur les vrais films et séries)
      if (!anime && (realMovie || realSeries)) {
        const rawGenres = (m.genres || []).map((x) => String(x || '').toLowerCase().trim());
        const normGenres = rawGenres.map(normalizeGenre);
        for (const def of GENRE_DEFS) {
          const matched = def.keywords.some((kw) => {
            const nkw = normalizeGenre(kw);
            return normGenres.some((g) => g === nkw || g.includes(nkw));
          });
          if (matched) {
            buckets.get(def.id)!.push(m);
          }
        }
      }
    }

    // Trier Box-Office par année la plus récente puis meilleure note
    boCandidates.sort((a, b) => (Number(b.year || 0) - Number(a.year || 0)) || (Number(b.rating || 0) - Number(a.rating || 0)));

    const sections = GENRE_DEFS
      .map((def) => ({
        id: def.id,
        title: def.title,
        seeAllKey: def.seeAllKey,
        items: buckets.get(def.id) || [],
      }))
      .filter((s) => s.items.length >= 2);

    return {
      swimming: swimList,
      ultraHd: uhdList,
      boxOffice: boCandidates.slice(0, 18),
      homeHeroItems: heroList,
      genreSections: sections,
    };
  }, [catalog]);

  const quickFilters = [
    { id: 'all', label: 'Tout' },
    { id: 'movies', label: 'Films' },
    { id: 'series', label: 'Séries' },
    { id: 'animes', label: 'Animés' },
    { id: '4k', label: '4K Ultra HD' },
    { id: 'natation', label: 'Natation' },
  ];

  return (
    <div className="w-full pb-28 max-w-6xl mx-auto space-y-2 pt-0 select-none bg-black border-none">
      {isSearching ? (
        <div className="px-3.5 pt-3 pb-4 space-y-4">
          {/* Barre de recherche sticky en haut (la bannière slide est masquée) */}
          <div className="sticky top-0 z-30 bg-black/95 backdrop-blur-md pt-1 pb-2.5 flex items-center gap-2 border-b border-white/10">
            <div className="flex-1 flex items-center bg-[#141a26] border border-white/15 rounded-xl px-3 py-2 focus-within:border-emerald-400">
              <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher un film, série, animé, drama..."
                className="w-full bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="text-slate-400 hover:text-white ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                setIsSearchActive(false);
              }}
              className="text-xs font-bold text-slate-300 hover:text-white px-2 py-1.5 shrink-0"
            >
              Annuler
            </button>
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              {trimmedQuery ? `Résultats pour « ${searchQuery.trim()} »` : 'Tapez pour rechercher'}
            </h3>
            {trimmedQuery && (
              <span className="text-[11px] font-bold text-emerald-400">
                {searchResults.length} titre{searchResults.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          {trimmedQuery && searchResults.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10">
              Aucun résultat trouvé pour « {searchQuery.trim()} ».
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {(trimmedQuery ? searchResults : catalog.slice(0, 18)).map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (isDramaShort(item) && onOpenShorts) {
                      onOpenShorts(item);
                    } else {
                      onSelectMedia(item);
                    }
                  }}
                  className="cursor-pointer group active:scale-95 transition-transform"
                >
                  <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#101622] border border-white/10">
                    <img
                      src={optimizeImageUrl(item.poster, 'poster')}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {item.platform && (
                      <PlatformMiniBadge
                        platformId={item.platform}
                        className="absolute top-1 left-1 z-10 pointer-events-none"
                      />
                    )}
                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[8px] font-black text-emerald-300">
                      {isDramaShort(item) ? 'SHORT' : item.type === 'series' ? 'SÉRIE' : 'FILM'}
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-white line-clamp-2 mt-1 leading-tight">
                    {item.title}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
      {/* 1. HERO TOP BANNER (HAUTEUR COMPACTE 330px, FOND TOTALEMENT VISIBLE) */}
      <AppHeader
        onOpenAccount={onOpenAccount}
        onOpenSearch={() => {
          setIsSearchActive(true);
          onOpenSearch();
        }}
        onOpenNotifications={onOpenNotifications}
        unreadNotificationsCount={unreadNotificationsCount}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
      />
      <HeroBanner
        items={homeHeroItems.length > 0 ? homeHeroItems : catalog.slice(0, 6)}
        onPlay={onPlayDirect}
        onOpenDetail={onSelectMedia}
        isVip={isVip}
        adConfig={adConfig}
        pageKey="home"
      />

      {/* 2. BLOCS PLATEFORMES STREAMING EN FOND BLANC (NETFLIX, DISNEY+, PRIME VIDEO, APPLE TV+...) */}
      <PlatformLogoStrip onSelectPlatform={onSelectPlatform} />

      {/* 3. REPRENDRE LA LECTURE (AU-DESSUS, AVANT TOUS LES AUTRES BLOCS COMME DEMANDÉ) */}
      {history.length > 0 && selectedQuickFilter === 'all' && (
        <div className="w-full py-1.5 select-none bg-black">
          <div className="flex items-center justify-between px-3.5 mb-1.5">
            <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight flex items-center gap-1.5">
              <span>{appLang === 'en' ? 'Continue Watching' : 'Reprendre la lecture'}</span>
            </h3>
          </div>

          <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar px-3.5 pb-1">
            {history.slice(0, 5).map((h) => (
              <div
                key={h.item.id}
                onClick={() => onPlayDirect(h.item)}
                className="relative flex flex-col flex-shrink-0 w-[140px] cursor-pointer group active:scale-95 transition-transform"
              >
                <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-[#0d121c] shadow-md border border-white/10">
                  <img
                    src={optimizeImageUrl(h.item.backdrop || h.item.poster, 'thumb')}
                    alt={h.item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <div className="w-8 h-8 rounded-full bg-cyan-400/90 text-black flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>

                  <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${Math.max(h.progressPercent, 20)}%` }}
                    />
                  </div>
                </div>

                <h4 className="text-[11px] font-semibold text-slate-200 line-clamp-1 mt-1">
                  {h.item.title}
                </h4>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. FILMS TENDANCES (FRANÇAIS PAR DÉFAUT) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'movies') && trendingMovies.length > 0 && (
        <MediaRow
          title={appLang === 'en' ? 'Trending Movies' : 'Films Tendances'}
          items={trendingMovies}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Trending Movies')}
        />
      )}

      {/* Bannière horizontale stratégique #1 (invisible si vide) */}
      <AdBannerSlot slotId="home_banner_1" adConfig={adConfig} isVip={isVip} />

      {/* 5. SÉRIES TENDANCES (FRANÇAIS PAR DÉFAUT) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'series') && trendingSeries.length > 0 && (
        <MediaRow
          title={appLang === 'en' ? 'Trending Series' : 'Séries Tendances'}
          items={trendingSeries}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Trending Series')}
        />
      )}

      {/* 6. DRAMAS SHORTS (SECTION DÉDIÉE AUX DRAMAS COURTS / DRAMABOX / DRAMAWAVE) */}
      {dramaShortsList.length > 0 && (
        <div className="w-full py-2 select-none bg-black">
          <div className="flex items-center justify-between px-3.5 mb-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-gradient-to-r from-rose-500 to-amber-500 text-black font-black text-[10px] uppercase tracking-wider">
                Shorts
              </span>
              <h3 className="text-sm sm:text-base font-black text-white tracking-tight">
                {appLang === 'en' ? 'Dramas & Mini-Series' : 'Dramas & Mini-Séries'}
              </h3>
            </div>
            <button
              onClick={() => onSeeAllCategory('Dramas Shorts')}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              {appLang === 'en' ? 'See all' : 'Voir tout'}
            </button>
          </div>

          <div className="flex items-start gap-3 overflow-x-auto no-scrollbar px-3.5 pb-1">
            {dramaShortsList.slice(0, 20).map((drama) => {
              const epTotal = drama.seasons?.[0]?.episodes?.length || drama.episodesCount || 80;
              return (
                <div
                  key={drama.id}
                  onClick={() => (onOpenShorts ? onOpenShorts(drama) : onSelectMedia(drama))}
                  className="relative flex flex-col flex-shrink-0 w-[115px] sm:w-[130px] cursor-pointer group active:scale-95 transition-transform"
                >
                  <div className="relative aspect-[9/16] w-full rounded-xl overflow-hidden bg-[#0d121c] shadow-lg border border-white/10 group-hover:border-rose-500/50 transition-colors">
                    <img
                      src={optimizeImageUrl(drama.poster, 'poster')}
                      alt={drama.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    {/* Badge Haut Droit exact : VF Doublé, VF ou VOSTFR */}
                    <div className="absolute top-1.5 right-1.5 pointer-events-none z-10">
                      <span className="px-1.5 py-0.5 rounded bg-black/85 border border-emerald-400/80 text-emerald-300 font-black text-[8px] tracking-tight shadow">
                        {/doubl|vf/i.test(String(drama.language || drama.badge || ''))
                          ? 'VF Doublé'
                          : /vost/i.test(String(drama.language || drama.badge || ''))
                            ? 'VOSTFR'
                            : 'VF'}
                      </span>
                    </div>

                    {/* Badge Bas : Épisodes (ex 80 Éps) */}
                    <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none">
                      <span className="px-1.5 py-0.5 rounded bg-black/80 text-amber-300 font-extrabold text-[8.5px] shadow">
                        ⭐ {drama.rating || '9,2'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-600/90 text-white font-black text-[8px] shadow">
                        {epTotal} Éps
                      </span>
                    </div>

                    {/* Play Icon Hover */}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </div>

                  <h4 className="text-[11.5px] font-bold text-white line-clamp-1 mt-1.5 group-hover:text-rose-400 transition-colors">
                    {drama.title}
                  </h4>
                  <p className="text-[9.5px] text-slate-400 line-clamp-1">
                    {drama.genres?.[0] || 'Drama'} • Format Vertical
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bannière horizontale stratégique #2 (après 2 blocs : Trending Series + Dramas) */}
      <AdBannerSlot slotId="home_banner_2" adConfig={adConfig} isVip={isVip} />

      {/* 6. ANIMÉS & MANGAS (UNIQUEMENT Animés & Mangas, STRICTEMENT SÉPARÉS) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'animes') && animes.length > 0 && (
        <MediaRow
          title={appLang === 'en' ? 'Animes & Mangas' : 'Animés & Mangas'}
          items={animes}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Animés')}
        />
      )}

      {/* 7. K-DRAMA (JUSTE APRÈS ANIMÉS & MANGAS) */}
      {selectedQuickFilter === 'all' && kDramas.length > 0 && (
        <MediaRow
          title="K-Drama"
          items={kDramas}
          onSelect={onSelectMedia}
          onSeeAll={() => onSelectPlatform('kdrama')}
        />
      )}

      {/* 8. HORREUR & ÉPOUVANTE (JUSTE APRÈS K-DRAMA) */}
      {selectedQuickFilter === 'all' &&
        genreSections
          .filter((sec) => sec.id === 'horror')
          .map((sec) => (
            <MediaRow
              key={sec.id}
              title={sec.title}
              items={sec.items}
              onSelect={onSelectMedia}
              onSeeAll={() => onSeeAllCategory(sec.seeAllKey)}
            />
          ))}

      {/* 9. 4K ULTRA HD (STRICTEMENT VRAIS FILMS & SÉRIES, ZÉRO ANIMÉ) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === '4k') && ultraHd.length > 0 && (
        <MediaRow
          title={appLang === 'en' ? '4K Ultra HD Movies & Series' : 'Films & Séries 4K Ultra HD'}
          items={ultraHd}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('4K Ultra HD')}
        />
      )}

      {/* 10. BOX-OFFICE (STRICTEMENT VRAIS FILMS RÉCENTS) */}
      {selectedQuickFilter === 'all' && boxOffice.length > 0 && (
        <MediaRow
          title={appLang === 'en' ? 'Box-Office Movies' : 'Box-Office Films'}
          items={boxOffice}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Box-Office 2026')}
        />
      )}

      {/* Bannière horizontale stratégique #3 */}
      {selectedQuickFilter === 'all' && (
        <AdBannerSlot slotId="home_banner_1" adConfig={adConfig} isVip={isVip} />
      )}

      {/* 11+. TOUTES LES AUTRES CATÉGORIES DE GENRES (HORS HORREUR DÉJÀ AFFICHÉE APRÈS K-DRAMA) */}
      {selectedQuickFilter === 'all' &&
        genreSections
          .filter((sec) => sec.id !== 'horror')
          .map((sec, idx) => (
            <React.Fragment key={sec.id}>
              <MediaRow
                title={sec.title}
                items={sec.items}
                onSelect={onSelectMedia}
                onSeeAll={() => onSeeAllCategory(sec.seeAllKey)}
              />
              {idx === 2 && (
                <AdBannerSlot slotId="home_banner_1" adConfig={adConfig} isVip={isVip} />
              )}
            </React.Fragment>
          ))}

      {/* 14. MASTERCLASSES NATATION (SECTION SPORT EXCLUSIVE) */}
      {(selectedQuickFilter === 'all' || selectedQuickFilter === 'natation') && swimming.length > 0 && (
        <MediaRow
          title={appLang === 'en' ? 'Swimming Masterclasses & Training' : 'Masterclasses Natation & Entraînements'}
          items={swimming}
          onSelect={onSelectMedia}
          onSeeAll={() => onSeeAllCategory('Natation')}
        />
      )}
        </>
      )}
    </div>
  );
};
