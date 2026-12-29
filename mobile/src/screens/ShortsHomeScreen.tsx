import React, { useState, useEffect } from 'react';
import { MediaItem } from '../types';
import {
  Flame,
  Play,
  Star,
  Crown,
  Search,
  ChevronRight,
  ChevronDown,
  X,
  Clapperboard,
  TrendingUp,
  Layers,
  Bookmark,
  Menu,
} from 'lucide-react';

import { AdBannerSlot } from '../components/AdBannerSlot';
import { fuzzyFilterAndRank } from '../utils/fuzzySearch';

interface ShortsHomeScreenProps {
  catalog: MediaItem[];
  onSelectDrama: (drama: MediaItem, episodeNum?: number, playImmediately?: boolean) => void;
  onOpenVip: () => void;
  onOpenMenu?: () => void;
  isVip: boolean;
  adConfig?: any;
}

export const ShortsHomeScreen: React.FC<ShortsHomeScreenProps> = ({
  catalog,
  onSelectDrama,
  onOpenVip,
  onOpenMenu,
  isVip,
  adConfig,
}) => {
  // Helper to identify short drama
  const isDramaShort = (m: MediaItem): boolean => {
    const t = (m.title || '').toLowerCase();
    const g = (m.genres || []).map((x) => x.toLowerCase());
    return (
      m.id.startsWith('flextv-') ||
      m.id.startsWith('dramapops-') ||
      m.id.startsWith('reelshort-') ||
      m.id.startsWith('shortmax-') ||
      m.id.startsWith('drama-short-') ||
      m.type === ('short-drama' as any) ||
      m.category === 'drama-short' ||
      m.category === 'drama' ||
      g.some((x) =>
        ['short drama', 'drama short', 'shorts', 'short', 'dramabox', 'dramawave', 'reelshort', 'shortmax', 'netshort', 'mini-série', 'vertical', 'flextv'].includes(x)
      ) ||
      Boolean(m.isShortDrama) ||
      t.includes('(flextv)') ||
      t.includes('(dramawave)') ||
      t.includes('(dramapops)') ||
      t.includes('(reelshort)') ||
      t.includes('wedding takeover') ||
      t.includes('operation love')
    );
  };

  // Strictly filter for genuine short dramas only (never fall back to movies/series)
  const dramaList = catalog.filter(isDramaShort);
  const dramas = dramaList;

  // Sub-nav tabs: Accueil | Catégories | Marque
  const [activeNav, setActiveNav] = useState<'accueil' | 'categories' | 'marque'>('accueil');
  const [activeHeroIndex, setActiveHeroIndex] = useState<number>(0);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [dramaSearchQuery, setDramaSearchQuery] = useState<string>('');

  const trimmedDramaQuery = dramaSearchQuery.trim();
  const searchedDramas = trimmedDramaQuery
    ? fuzzyFilterAndRank(dramas, trimmedDramaQuery, (d) => ({
        primary: d.title || '',
        secondary: (d as any).originalTitle || '',
        tags: [...(d.genres || []), d.language || '', (d as any).badge || ''],
        body: d.synopsis || '',
      }))
    : dramas;

  // Détection stricte des dramas VRAIMENT doublés en français (voix VF) — jamais les VOSTFR
  const isFrenchDubbedDrama = (d: MediaItem): boolean => {
    const tier = String((d as any).audioTier || '').toLowerCase();
    if (tier === 'dubbed_fr' || tier === 'vf_dubbed') return true;
    if (tier === 'vostfr' || tier === 'sub_fr' || tier === 'vo') return false;
    const combined = `${d.language || ''} ${(d as any).badge || ''} ${d.title || ''}`.toLowerCase();
    if (/vost|sous-titr|\bsub\b|\bvo\b/.test(combined) && !/doubl[eé]|dubbed|\bvf\b/.test(combined)) {
      return false;
    }
    if (/vost|sous-titr/.test(`${d.language || ''} ${(d as any).badge || ''}`.toLowerCase())) {
      return false;
    }
    return /doubl[eé]|dubbed|\bvf\b|fran[cç]ais/.test(combined);
  };

  // Tri permanent : les dramas doublés VF passent TOUJOURS devant, même si un non-doublé vient d'être publié
  const prioritizedDramas = [...dramas].sort(
    (a, b) => Number(isFrenchDubbedDrama(b)) - Number(isFrenchDubbedDrama(a))
  );

  // Filtered featured short dramas (STRICTEMENT VF doublés en premier) + sponsored slider banners
  const baseFeaturedDramas = prioritizedDramas.slice(0, 6);
  const dramaSliderAds = (!isVip && adConfig?.enabled && Array.isArray(adConfig?.sliderAds))
    ? adConfig.sliderAds.filter(
        (ad: any) =>
          ad &&
          ad.enabled &&
          ad.imageUrl &&
          String(ad.imageUrl).trim() &&
          (!ad.pages || ad.pages === 'all' || ad.pages === 'dramas')
      )
    : [];
  const featuredDramas: Array<MediaItem & { __isSponsoredAd?: boolean; __targetUrl?: string; __ctaText?: string }> = [];
  if (dramaSliderAds.length === 0) {
    featuredDramas.push(...baseFeaturedDramas);
  } else {
    let adIdx = 0;
    baseFeaturedDramas.forEach((d, i) => {
      featuredDramas.push(d);
      if ((i === 0 || i === 2 || i === 4) && adIdx < dramaSliderAds.length) {
        const ad = dramaSliderAds[adIdx++];
        featuredDramas.push({
          ...d,
          id: `drama-ad-${ad.id}`,
          title: ad.title || 'Annonce Partenaire',
          poster: ad.imageUrl,
          backdrop: ad.imageUrl,
          genres: ['Sponsorisé'],
          __isSponsoredAd: true,
          __targetUrl: ad.targetUrl || '',
          __ctaText: ad.ctaText || 'Découvrir',
        });
      }
    });
  }
  const heroDrama = featuredDramas[activeHeroIndex] || dramas[0];

  // Auto-slide hero banner every 5.5s
  useEffect(() => {
    if (featuredDramas.length <= 1) return;
    const timer = setInterval(() => {
      setActiveHeroIndex((prev) => (prev + 1) % featuredDramas.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [featuredDramas.length]);

  // Filter helpers (chaque catégorie trie toujours les dramas doublés VF en premier)
  const filterByGenre = (keywords: string[]) =>
    prioritizedDramas.filter((d) => {
      const g = (d.genres || []).map((x) => x.toLowerCase());
      const t = (d.title || '').toLowerCase();
      const s = (d.synopsis || '').toLowerCase();
      return keywords.some((k) => g.some((gg) => gg.includes(k)) || t.includes(k) || s.includes(k));
    });

  const frenchDubbed = prioritizedDramas.filter(isFrenchDubbedDrama);
  const nonDubbedDramas = prioritizedDramas.filter((d) => !isFrenchDubbedDrama(d));
  const newVideos = prioritizedDramas.slice(0, 12);
  const billionaires = filterByGenre(['milliardaire', 'billionaire', 'ceo', 'tycoon', 'patron', 'magnat', 'héritier', 'héritière', 'pdg', 'riche']);
  const revenge = filterByGenre(['vengeance', 'trahison', 'revanche', 'payback', 'devil', 'divorce', 'rejet']);
  const romance = filterByGenre(['romance', 'amour', 'mariage', 'épouse', 'mari', 'love', 'passion', 'bébé', 'enceinte']);
  const werewolfs = filterByGenre(['werewolf', 'alpha', 'loup', 'meute', 'vampire', 'fantastique', 'magie', 'mafia', 'action', 'combat', 'roi']);
  const familyDrama = filterByGenre(['famille', 'mère', 'père', 'fille', 'fils', 'secret', 'drame', 'destin']);

  // Badge langue fidèle : "Doublé VF" uniquement si vraiment doublé, sinon "VOSTFR"
  const getLangBadge = (item: MediaItem): string => {
    return isFrenchDubbedDrama(item) ? 'Doublé VF' : 'VOSTFR';
  };

  // ═══════════════════════════════════════
  // CATEGORIES DRAWER & FILTERING (SCREENSHOT 3 & 4 REFERENCE)
  // ═══════════════════════════════════════
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<'Genres' | 'Identités' | 'Intrigues' | 'Acteurs' | 'Actrices'>('Genres');
  const [selectedTag, setSelectedTag] = useState<string>('Tous les Genres');

  const CATEGORY_GROUPS = {
    Genres: [
      'Tous les Genres',
      'Romance',
      'Vengeance',
      'Milliardaire',
      'Magie & Sorts',
      'Mafia & Action',
      'Fantastique',
      'Drame Familial',
      'DOUBLÉ VF',
      'VOSTFR',
      'DramaWave',
      'FlexTV',
    ],
    Acteurs: [
      'Tous les Acteurs',
      'Cameron Saffle',
      'Samuel O Morgan',
      'Ben Armstrong',
      'Jordan Roy Frank',
      'Drew Ater',
      'Ian Schutzman',
      'J.J. Michaels',
      'Aaron Oberst',
      'Adam Daniel',
      'James Oblak',
      'David James',
      'Tim Stein',
      'Chad Wrinkles',
      'Thomas William King',
      'Griffin Blazi',
      'Tristan Rewald',
      'Harrison Harber',
      'Justin Daniel Price',
      'Ali Dadalou',
    ],
    Actrices: [
      'Toutes les Actrices',
      'Sarah Loren',
      'Emma Vance',
      'Clara Dupont',
      'Elena Gilbert',
      'Jessica Lee',
      'Sophia Clark',
      'Chloe Martin',
      'Audrey Miller',
    ],
    Identités: [
      'Toutes les Identités',
      'Milliardaire',
      'Héritier Secret',
      'PDG / CEO',
      'Gendre Rejeté',
      'Loup-Garou / Alpha',
      'Mafia / Boss',
      'Médecin Prodige',
      'Garde du Corps',
    ],
    Intrigues: [
      'Toutes les Intrigues',
      'Vengeance',
      'Contrat de Mariage',
      'Amour Impossible',
      'Retour Triomphal',
      'Trahison',
      'Coup de Foudre',
      'Double Vie',
    ],
  };

  // Filter items in Category tab
  const categoryItems = dramas.filter((d) => {
    if (selectedTag.startsWith('Tous') || selectedTag.startsWith('Toutes')) return true;
    const t = (d.title || '').toLowerCase();
    const s = (d.synopsis || '').toLowerCase();
    const b = ((d as any).badge || '').toLowerCase();
    const l = ((d as any).language || '').toLowerCase();
    const g = (d.genres || []).map((x) => x.toLowerCase());
    const tagLower = selectedTag.toLowerCase();
    if (tagLower === 'magie & sorts') return t.includes('sorts') || t.includes('magie') || s.includes('sorts') || g.some((x) => x.includes('fantastique'));
    if (tagLower === 'mafia & action') return t.includes('mafia') || t.includes('boss') || g.some((x) => x.includes('action') || x.includes('mafia'));
    if (tagLower === 'drame familial') return t.includes('maman') || t.includes('épouse') || t.includes('mariage') || g.some((x) => x.includes('drame'));
    return t.includes(tagLower) || s.includes(tagLower) || b.includes(tagLower) || l.includes(tagLower) || g.some((x) => x.includes(tagLower));
  });

  return (
    <div className="relative w-full min-h-screen bg-black text-white pb-28 max-w-6xl mx-auto select-none border-none">

      {/* ═══════════════════════════════════════
          1. HEADER TRANSPARENT FLOTTANT SUR LA BANNIÈRE
          (La bannière monte jusqu'en haut, logo au-dessus, pas de fond noir)
         ═══════════════════════════════════════ */}
      <header
        className={`z-30 px-3.5 pt-3 pb-1 transition-all ${
          activeNav === 'accueil' && !isSearchOpen
            ? 'absolute top-0 inset-x-0 bg-gradient-to-b from-black/90 via-black/40 to-transparent pointer-events-auto'
            : 'sticky top-0 bg-black/95 backdrop-blur-md border-b border-white/5'
        }`}
      >
        {/* Top bar : Menu + Logo Koda + Boutons Search & VIP */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {onOpenMenu && (
              <button
                type="button"
                onClick={onOpenMenu}
                className="p-1.5 rounded-lg text-white/95 hover:bg-white/10 active:scale-95 transition-transform cursor-pointer"
                aria-label="Ouvrir le menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-500 via-amber-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-rose-500/30">
              <span className="text-white text-sm font-black">K</span>
            </div>
            <div>
              <span className="text-sm font-black tracking-tight text-white drop-shadow-md">
                Ko<span className="text-rose-400">da</span>
              </span>
              <div className="text-[8.5px] text-slate-300 font-semibold leading-tight drop-shadow">
                Shorts & Dramas
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen((prev) => {
                  const next = !prev;
                  if (!next) setDramaSearchQuery('');
                  return next;
                });
              }}
              className={`w-8 h-8 flex items-center justify-center rounded-full backdrop-blur-md border transition-colors active:scale-90 ${
                isSearchOpen
                  ? 'bg-rose-500 border-rose-400 text-white'
                  : 'bg-black/40 border-white/10 hover:bg-white/15 text-slate-200'
              }`}
              title="Rechercher un drama"
            >
              {isSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenVip}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black tracking-wide transition-all active:scale-95 shadow-lg ${
                isVip
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                  : 'bg-gradient-to-r from-[#dfab52] to-[#f7d692] text-black'
              }`}
            >
              <Crown className="w-3 h-3 fill-current" />
              <span>{isVip ? 'VIP' : 'PASS'}</span>
            </button>
          </div>
        </div>

        {/* Barre de recherche Dramas (affichée au clic sur la loupe) */}
        {isSearchOpen ? (
          <div className="pb-2.5 pt-1 flex items-center gap-2">
            <div className="flex-1 flex items-center bg-[#141a26] border border-white/15 rounded-xl px-3 py-2 focus-within:border-rose-500">
              <Search className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                autoFocus
                value={dramaSearchQuery}
                onChange={(e) => setDramaSearchQuery(e.target.value)}
                placeholder="Rechercher un drama, un genre, VF..."
                className="w-full bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
              />
              {dramaSearchQuery && (
                <button
                  type="button"
                  onClick={() => setDramaSearchQuery('')}
                  className="text-slate-400 hover:text-white ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setDramaSearchQuery('');
                setIsSearchOpen(false);
              }}
              className="text-xs font-bold text-slate-300 hover:text-white px-2 py-1.5"
            >
              Fermer
            </button>
          </div>
        ) : (
          /* Sous-onglets : Accueil | Catégories | Marque */
          <div className="flex items-center gap-6 px-0.5">
            {(['accueil', 'categories', 'marque'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveNav(tab)}
                className={`pb-2 text-xs font-black capitalize transition-all relative drop-shadow ${
                  activeNav === tab ? 'text-white' : 'text-slate-300/80 hover:text-white'
                }`}
              >
                {tab === 'accueil' ? 'Accueil' : tab === 'categories' ? 'Catégories' : 'Marque'}
                {activeNav === tab && (
                  <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
                )}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* ═══════════════════════════════════════
          RÉSULTATS DE RECHERCHE DRAMAS (MASQUE LA BANNIÈRE)
         ═══════════════════════════════════════ */}
      {isSearchOpen && (
        <div className="px-3.5 pt-3 pb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black text-white uppercase tracking-wider">
              {trimmedDramaQuery ? `Résultats pour « ${dramaSearchQuery.trim()} »` : 'Tous les dramas'}
            </h3>
            <span className="text-[11px] text-rose-400 font-bold">
              {searchedDramas.length} titre{searchedDramas.length > 1 ? 's' : ''}
            </span>
          </div>
          {searchedDramas.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 bg-white/5 rounded-2xl border border-white/10">
              Aucun drama trouvé pour « {dramaSearchQuery.trim()} ».
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {searchedDramas.map((d) => (
                <div
                  key={d.id}
                  onClick={() => onSelectDrama(d, 1, false)}
                  className="cursor-pointer group active:scale-95 transition-transform"
                >
                  <div className="relative aspect-[9/15] rounded-xl overflow-hidden bg-[#101622] border border-white/10">
                    <img
                      src={d.poster}
                      alt={d.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[8px] font-black text-emerald-300">
                      {getLangBadge(d)}
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-white line-clamp-2 mt-1 leading-tight">
                    {d.title}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════
          TAB 1: ACCUEIL
         ═══════════════════════════════════════ */}
      {!isSearchOpen && activeNav === 'accueil' && (
        <>
          {/* ── 2. BANNIÈRE HERO QUI MONTE TOUT EN HAUT (HAUTEUR AJUSTÉE +18% ~340px) ── */}
          {heroDrama && (
            <div className="relative w-full h-[340px] sm:h-[370px] overflow-hidden bg-black select-none">
              {/* Image d'affiche qui prend tout le haut de l'écran (miniature réelle du drama) */}
              <img
                src={heroDrama.poster || heroDrama.backdrop}
                alt={heroDrama.title}
                className="w-full h-full object-cover object-top transition-opacity duration-700"
              />

              {/* Dégradés cinématiques supérieur & inférieur */}
              <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/20 to-black pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black via-black/85 to-transparent pointer-events-none" />

              {/* Contenu bas de la bannière : badges, titre, bouton Jouer, pagination */}
              <div className="absolute bottom-3 inset-x-3.5 z-20 flex flex-col items-start gap-1.5">
                {/* Pastilles Trope & Langue */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[8.5px] font-black uppercase tracking-wide shadow-md">
                    {getLangBadge(heroDrama)}
                  </span>
                  {(heroDrama.genres || []).slice(0, 2).map((g) => (
                    <span
                      key={g}
                      className="px-2 py-0.5 rounded-full bg-black/60 border border-white/20 text-white text-[8.5px] font-semibold backdrop-blur-xs"
                    >
                      {g}
                    </span>
                  ))}
                </div>

                {/* Titre */}
                <h2 className="text-base sm:text-lg font-black text-white leading-tight line-clamp-1 drop-shadow-lg">
                  {heroDrama.title}
                </h2>

                {/* Note + Nombre d'épisodes */}
                <div className="flex items-center gap-2 text-[10px] text-slate-300 font-semibold drop-shadow">
                  <div className="flex items-center gap-0.5 text-amber-400 font-bold">
                    <Star className="w-3 h-3 fill-current" />
                    <span>{heroDrama.rating || '9,5'}</span>
                  </div>
                  {heroDrama.episodesCount && (
                    <span>· {heroDrama.episodesCount} Éps courts</span>
                  )}
                </div>

                {/* Bouton blanc arrondi Jouer + Points indicateurs */}
                <div className="w-full flex items-center justify-between pt-1">
                  <button
                    onClick={() => {
                      if ((heroDrama as any).__isSponsoredAd) {
                        const u = (heroDrama as any).__targetUrl;
                        if (u && /^https?:\/\//i.test(u)) window.open(u, '_blank', 'noopener,noreferrer');
                      } else {
                        onSelectDrama(heroDrama, 1, false);
                      }
                    }}
                    className={`flex items-center gap-1.5 px-5 py-2 rounded-full font-black text-xs shadow-xl active:scale-95 transition-transform ${
                      (heroDrama as any).__isSponsoredAd
                        ? 'bg-emerald-400 text-black'
                        : 'bg-white text-black'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{(heroDrama as any).__isSponsoredAd ? ((heroDrama as any).__ctaText || 'Découvrir') : 'Jouer'}</span>
                  </button>

                  {/* Pagination dots */}
                  <div className="flex items-center gap-1">
                    {featuredDramas.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveHeroIndex(i)}
                        className={`rounded-full transition-all ${
                          i === activeHeroIndex
                            ? 'w-4 h-1 bg-white'
                            : 'w-1 h-1 bg-white/35 hover:bg-white/70'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bannière horizontale stratégique Dramas (invisible si vide) */}
          <AdBannerSlot slotId="dramas_banner" adConfig={adConfig} isVip={isVip} />

          {/* ── 3. SECTION PRIORITAIRE : 🇫🇷 DOUBLÉS EN FRANÇAIS (VF) EN TÊTE ── */}
          {frenchDubbed.length > 0 && (
            <section className="pt-4 pb-1">
              <div className="flex items-center justify-between px-3.5 mb-2.5">
                <h3 className="text-sm font-black text-white tracking-tight flex items-center gap-1.5">
                  <span>🇫🇷 Doublés en Français (VF)</span>
                </h3>
                <button
                  onClick={() => {
                    setSelectedTag('DOUBLÉ VF');
                    setActiveNav('categories');
                  }}
                  className="flex items-center gap-0.5 text-[11px] text-slate-400 font-semibold hover:text-white transition-colors"
                >
                  Voir tout <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="px-3.5 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {frenchDubbed.slice(0, 16).map((drama) => (
                  <div
                    key={drama.id}
                    onClick={() => onSelectDrama(drama, 1, false)}
                    className="shrink-0 w-28 cursor-pointer active:scale-95 transition-transform"
                  >
                    <div className="relative rounded-xl overflow-hidden bg-[#0d121c] border border-white/5 shadow mb-1.5" style={{ aspectRatio: '9/14' }}>
                      <img src={drama.poster} alt={drama.title} className="w-full h-full object-cover" loading="lazy" />
                      <div className="absolute top-1.5 right-1.5">
                        <span className="px-1.5 py-0.5 rounded-full bg-orange-500 text-white text-[8px] font-black shadow">Doublé VF</span>
                      </div>
                      {drama.episodesCount && (
                        <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full bg-black/80 text-slate-300 text-[8px] font-semibold">
                          {drama.episodesCount} Éps
                        </div>
                      )}
                    </div>
                    <p className="text-[10.5px] font-bold text-slate-200 line-clamp-2 leading-tight">{drama.title}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 4. SECTION "NOUVELLES VIDÉOS" (GRILLE 3 COLONNES — VF DOUBLÉS EN PREMIER) ── */}
          {newVideos.length > 0 && (
            <section className="pt-4 pb-1">
              <div className="flex items-center justify-between px-3.5 mb-2.5">
                <h3 className="text-sm font-black text-white tracking-tight">🔥 Nouvelles vidéos &amp; Tendances</h3>
                <button
                  onClick={() => setActiveNav('categories')}
                  className="flex items-center gap-0.5 text-[11px] text-slate-400 font-semibold hover:text-white transition-colors"
                >
                  Voir tout <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="px-3.5 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                {newVideos.slice(0, 9).map((drama) => (
                  <div
                    key={drama.id}
                    onClick={() => onSelectDrama(drama, 1, false)}
                    className="flex flex-col cursor-pointer active:scale-95 transition-transform group"
                  >
                    <div className="relative rounded-xl overflow-hidden bg-[#0d121c] shadow-md border border-white/5" style={{ aspectRatio: '9/14' }}>
                      <img
                        src={drama.poster}
                        alt={drama.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute top-1.5 right-1.5 z-10">
                        <span className={`px-1.5 py-0.5 rounded-full text-white text-[8px] font-black shadow-md ${isFrenchDubbedDrama(drama) ? 'bg-orange-500' : 'bg-slate-700/90'}`}>
                          {getLangBadge(drama)}
                        </span>
                      </div>
                      {drama.episodesCount && (
                        <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full bg-black/80 text-slate-300 text-[8px] font-semibold">
                          {drama.episodesCount} Éps
                        </div>
                      )}
                    </div>
                    <p className="mt-1 text-[10.5px] font-bold text-slate-200 line-clamp-2 leading-tight">
                      {drama.title}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Bannière publicitaire après "Nouvelles vidéos" */}
          <AdBannerSlot slotId="dramas_banner" adConfig={adConfig} isVip={isVip} />

          {/* ── 5. RANGÉES PAR CATÉGORIES (STYLE FILMS / ACCUEIL — VF DOUBLÉS EN PREMIER) ── */}
          {[
            { title: '💎 Milliardaires & PDG', tag: 'Milliardaire', items: billionaires },
            { title: '⚔️ Vengeance & Trahison', tag: 'Vengeance', items: revenge },
            { title: '❤️ Romance & Passion', tag: 'Romance', items: romance },
            { title: '🐺 Fantastique & Action', tag: 'Fantastique', items: werewolfs },
            { title: '🎭 Drame & Famille', tag: 'Drame Familial', items: familyDrama },
            { title: '🌐 Sous-titrés (VOSTFR)', tag: 'VOSTFR', items: nonDubbedDramas },
          ]
            .filter((row) => row.items.length > 0)
            .map((row, rowIdx) => (
              <React.Fragment key={row.title}>
                <section className="pt-4 pb-1">
                  <div className="flex items-center justify-between px-3.5 mb-2.5">
                    <h3 className="text-sm font-black text-white tracking-tight">{row.title}</h3>
                    <button
                      onClick={() => {
                        setSelectedTag(row.tag);
                        setActiveNav('categories');
                      }}
                      className="flex items-center gap-0.5 text-[11px] text-slate-400 font-semibold hover:text-white transition-colors"
                    >
                      Voir tout <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="px-3.5 flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                    {row.items.slice(0, 14).map((drama) => (
                      <div
                        key={drama.id}
                        onClick={() => onSelectDrama(drama, 1, false)}
                        className="shrink-0 w-28 cursor-pointer active:scale-95 transition-transform"
                      >
                        <div className="relative rounded-xl overflow-hidden bg-[#0d121c] border border-white/5 shadow mb-1.5" style={{ aspectRatio: '9/14' }}>
                          <img src={drama.poster} alt={drama.title} className="w-full h-full object-cover" loading="lazy" />
                          <div className="absolute top-1.5 right-1.5">
                            <span className={`px-1.5 py-0.5 rounded-full text-white text-[8px] font-black shadow ${isFrenchDubbedDrama(drama) ? 'bg-orange-500' : 'bg-slate-700/90'}`}>
                              {getLangBadge(drama)}
                            </span>
                          </div>
                          {drama.episodesCount && (
                            <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full bg-black/80 text-slate-300 text-[8px] font-semibold">
                              {drama.episodesCount} Éps
                            </div>
                          )}
                        </div>
                        <p className="text-[10.5px] font-bold text-slate-200 line-clamp-2 leading-tight">{drama.title}</p>
                      </div>
                    ))}
                  </div>
                </section>
                {(rowIdx === 1 || rowIdx === 3) && (
                  <AdBannerSlot slotId="dramas_banner" adConfig={adConfig} isVip={isVip} />
                )}
              </React.Fragment>
            ))}
        </>
      )}

      {/* ═══════════════════════════════════════
          TAB 2: CATÉGORIES (EXACTEMENT SCREENSHOT 3 REFERENCE)
         ═══════════════════════════════════════ */}
      {!isSearchOpen && activeNav === 'categories' && (
        <div className="pt-3 px-3.5">
          {/* Dropdown Selector Button (e.g. "Acteurs ⌵") */}
          <div className="mb-4">
            <button
              onClick={() => setIsCategoryModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#181d27] border border-white/10 text-xs font-bold text-white hover:bg-[#222937] active:scale-95 transition-all shadow-md"
            >
              <span>{selectedCategoryTab}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>

          {/* Section Title (e.g. "Films de tous les Acteurs") */}
          <div className="mb-3">
            <h3 className="text-sm font-extrabold text-white tracking-tight">
              {selectedTag.startsWith('Tous') || selectedTag.startsWith('Toutes')
                ? `Films de ${selectedTag}`
                : `Films de : ${selectedTag}`}
            </h3>
          </div>

          {/* Vertical List of items (Screenshot 3 Reference) */}
          <div className="space-y-3.5 pb-6">
            {categoryItems.map((drama) => (
              <div
                key={drama.id}
                onClick={() => onSelectDrama(drama, 1, false)}
                className="flex items-start gap-3 cursor-pointer p-1.5 rounded-xl hover:bg-white/5 active:scale-98 transition-transform"
              >
                {/* Poster on left with badge top right */}
                <div className="relative shrink-0 w-24 rounded-xl overflow-hidden bg-[#0d121c] border border-white/10 shadow-lg" style={{ aspectRatio: '9/14' }}>
                  <img
                    src={drama.poster}
                    alt={drama.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-1.5 right-1.5">
                    <span className="px-1.5 py-0.5 rounded-full bg-orange-500 text-white text-[7.5px] font-black shadow">
                      {getLangBadge(drama)}
                    </span>
                  </div>
                </div>

                {/* Info on right: Title, Views & Favorites, Synopsis snippet */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <h4 className="text-xs font-black text-white line-clamp-1 leading-snug mb-1">
                    {drama.title}
                  </h4>

                  {/* Views & Favorites */}
                  <div className="flex items-center gap-3 text-[10px] text-slate-400 font-semibold mb-1.5">
                    <div className="flex items-center gap-1">
                      <Play className="w-3 h-3 fill-current text-slate-400" />
                      <span>{(drama as any).viewsCount || '1.2M'}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Bookmark className="w-3 h-3 fill-current text-slate-400" />
                      <span>{(drama as any).likesCount || '45k'}</span>
                    </div>
                  </div>

                  {/* Synopsis snippet (2 lines max) */}
                  <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                    {drama.synopsis || `${drama.title} est une série dramatique courte captivante.`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════
          TAB 3: MARQUE (Sources & Plateformes)
         ═══════════════════════════════════════ */}
      {!isSearchOpen && activeNav === 'marque' && (
        <div className="pt-4 px-3.5">
          <h3 className="text-sm font-black text-white mb-4">Plateformes & Réseaux Partenaires</h3>
          {(() => {
            const brands: Record<string, MediaItem[]> = {};
            dramas.forEach((d) => {
              const src = (d as any).sourceMetadata?.sourceName || (d as any).sourceName || 'FlexTV';
              if (!brands[src]) brands[src] = [];
              brands[src].push(d);
            });
            const brandEntries = Object.entries(brands);
            return brandEntries.map(([brand, items]) => (
              <div key={brand} className="mb-6">
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-600 to-emerald-500 flex items-center justify-center">
                      <Layers className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-xs font-black text-white">{brand}</span>
                    <span className="text-[9px] text-slate-500">({items.length} séries)</span>
                  </div>
                </div>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {items.slice(0, 8).map((drama) => (
                    <div
                      key={drama.id}
                      onClick={() => onSelectDrama(drama, 1, false)}
                      className="shrink-0 w-24 cursor-pointer active:scale-95 transition-transform"
                    >
                      <div className="relative rounded-xl overflow-hidden bg-[#0d121c] border border-white/5 shadow mb-1" style={{ aspectRatio: '9/14' }}>
                        <img src={drama.poster} alt={drama.title} className="w-full h-full object-cover" loading="lazy" />
                        <div className="absolute top-1 right-1">
                          <span className="px-1.5 py-0.5 rounded-full bg-orange-500 text-white text-[7.5px] font-black shadow">{getLangBadge(drama)}</span>
                        </div>
                      </div>
                      <p className="text-[9.5px] font-bold text-slate-200 line-clamp-2 leading-tight">{drama.title}</p>
                    </div>
                  ))}
                </div>
              </div>
            ));
          })()}
        </div>
      )}

      {/* ═══════════════════════════════════════
          CATEGORIES MODAL / BOTTOM SHEET (SCREENSHOT 4 REFERENCE)
         ═══════════════════════════════════════ */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md mx-auto bg-[#13161f] rounded-t-3xl border-t border-white/10 p-4 max-h-[80vh] flex flex-col shadow-2xl">
            {/* Header: Catégories + Close X */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
              <h3 className="text-sm font-extrabold text-white">Catégories</h3>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center active:scale-90 transition-transform"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Split layout: Left Categories Sidebar, Right Pill Tags */}
            <div className="flex-1 flex overflow-hidden gap-3 min-h-[300px]">
              {/* Left Column (Vertical Tabs) */}
              <div className="w-28 shrink-0 flex flex-col gap-1 border-r border-white/10 pr-2">
                {(['Acteurs', 'Actrices', 'Identités', 'Intrigues'] as const).map((catName) => (
                  <button
                    key={catName}
                    onClick={() => setSelectedCategoryTab(catName)}
                    className={`text-left py-2 px-2.5 rounded-xl text-xs font-bold transition-all ${
                      selectedCategoryTab === catName
                        ? 'text-rose-500 font-extrabold bg-white/5'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {catName}
                  </button>
                ))}
              </div>

              {/* Right Column (Pills Grid) */}
              <div className="flex-1 overflow-y-auto no-scrollbar pl-1">
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_GROUPS[selectedCategoryTab].map((tag) => (
                    <button
                      key={tag}
                      onClick={() => {
                        setSelectedTag(tag);
                        setIsCategoryModalOpen(false);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 ${
                        selectedTag === tag
                          ? 'bg-rose-600 text-white font-bold shadow-md shadow-rose-600/30'
                          : 'bg-[#1e2330] hover:bg-[#282f42] text-slate-200 border border-white/5'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
