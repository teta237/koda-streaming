import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, Heart, Share2, Play, Film, X, Star } from 'lucide-react';
import { MediaItem } from '../types';
import { fetchMediaOverview, fetchMediaTrailer, MediaOverviewPayload } from '../services/api';
import { PlatformMiniBadge } from '../components/PlatformLogoStrip';
import { ProgressiveImage } from '../components/ProgressiveImage';
import { optimizeImageUrl } from '../utils/imageOptim';

interface MediaOverviewScreenProps {
  media: MediaItem;
  catalog: MediaItem[];
  isFavorite: boolean;
  onToggleFavorite: (item: MediaItem) => void;
  onBack: () => void;
  onPlay: (enrichedMedia: MediaItem) => void;
  onSelectSimilar: (item: MediaItem) => void;
  onOpenSearch: () => void;
}

export const MediaOverviewScreen: React.FC<MediaOverviewScreenProps> = ({
  media,
  catalog,
  isFavorite,
  onToggleFavorite,
  onBack,
  onPlay,
  onSelectSimilar,
  onOpenSearch,
}) => {
  const [overview, setOverview] = useState<MediaOverviewPayload | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState<boolean>(true);
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState<boolean>(false);
  const [isTrailerOpen, setIsTrailerOpen] = useState<boolean>(false);
  const [fallbackTrailerKey, setFallbackTrailerKey] = useState<string>('');
  const [isLoadingTrailer, setIsLoadingTrailer] = useState<boolean>(false);
  const [shareToast, setShareToast] = useState<string>('');

  const heroImage = optimizeImageUrl(media.backdrop || media.poster, 'hero');

  useEffect(() => {
    let cancelled = false;
    setOverview(null);
    setIsSynopsisExpanded(false);
    setIsTrailerOpen(false);
    setFallbackTrailerKey('');
    setIsLoadingTrailer(false);
    setIsLoadingMeta(true);

    fetchMediaOverview(media.id)
      .then((res) => {
        if (!cancelled && res) setOverview(res);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, [media.id]);

  const activePlatform = overview?.platform || media.platform || overview?.platforms?.[0] || media.platforms?.[0];
  const ageLabel = overview?.ageLimit || media.ageRating || ((media as any).ageLimit !== '-12' ? (media as any).ageLimit : '') || '12';
  const runtimeLabel = overview?.runtimeText || media.duration || (media.type === 'series' ? `${media.seasons?.length || 1} Saison${(media.seasons?.length || 1) > 1 ? 's' : ''}` : '1h 45m');
  const imdbVal = overview?.imdbRating || media.imdbRating || (typeof media.rating === 'number' ? media.rating : 8.4);
  const trailerKey = overview?.trailerKey || media.trailerKey || fallbackTrailerKey;

  const handleOpenTrailer = () => {
    setIsTrailerOpen(true);
    if (!trailerKey && !isLoadingTrailer) {
      setIsLoadingTrailer(true);
      fetchMediaTrailer(media.id, media.title, media.year, isAnime)
        .then((key) => {
          if (key) setFallbackTrailerKey(key);
        })
        .finally(() => setIsLoadingTrailer(false));
    }
  };

  const isAnime =
    (media as any).category === 'anime' ||
    (media.genres || []).some((g) => /anim|manga|shonen/i.test(String(g)));
  const typeLabel = isAnime ? 'Animé' : media.type === 'series' ? 'Série' : 'Film';

  const rawDirector = overview?.director || media.director || '';
  const cleanDirector = /^(?:n\/a|production studio|réalisateur & production)$/i.test(String(rawDirector).trim())
    ? ''
    : String(rawDirector).trim();
  const cleanWriters = overview?.writers || media.writers || '';

  const synopsisText =
    overview?.synopsis ||
    media.synopsis ||
    'Découvrez ce titre en haute définition sur Koda.';

  const castList = useMemo(() => {
    if (overview?.cast && overview.cast.length > 0) return overview.cast;
    if (Array.isArray(media.castDetailed) && media.castDetailed.length > 0) {
      return media.castDetailed.map((c) => ({
        name: c.name,
        character: c.character || '',
        photoUrl: c.photoUrl || '',
      }));
    }
    const placeholder = /^(?:acteur\s*principal|second\s*r[oô]le|distribution\s*principale|acteurs\s*principaux|n\/a)$/i;
    const rawArr = Array.isArray(media.cast) ? media.cast : [];
    return rawArr
      .map((entry: any) => {
        if (typeof entry === 'string') {
          const clean = entry.trim();
          if (!clean || placeholder.test(clean)) return null;
          const paren = clean.match(/^([^(]+)\(([^)]+)\)$/);
          return paren
            ? { name: paren[1].trim(), character: paren[2].trim(), photoUrl: '' }
            : { name: clean, character: '', photoUrl: '' };
        }
        if (entry?.name && !placeholder.test(String(entry.name).trim())) {
          return {
            name: String(entry.name).trim(),
            character: String(entry.character || '').trim(),
            photoUrl: String(entry.avatar || entry.photoUrl || '').trim(),
          };
        }
        return null;
      })
      .filter(Boolean) as Array<{ name: string; character: string; photoUrl: string }>;
  }, [overview?.cast, media.castDetailed, media.cast]);

  const similarItems = useMemo(() => {
    const myGenres = new Set((media.genres || []).map((g) => String(g).toLowerCase()));
    const myPlats = new Set([
      ...(media.platforms || []),
      ...(media.platform ? [media.platform] : []),
    ]);

    return catalog
      .filter((item) => {
        if (!item || item.id === media.id) return false;
        const isShort =
          (item as any).category === 'drama-short' ||
          Boolean((item as any).isShortDrama) ||
          (item as any).type === 'short-drama';
        if (isShort) return false;
        return true;
      })
      .map((item) => {
        let score = 0;
        if (item.type === media.type) score += 4;
        const itemIsAnime = (item as any).category === 'anime' || (item.genres || []).some((g) => /anim|manga/i.test(String(g)));
        if (itemIsAnime === isAnime) score += 3;
        if (item.platform && myPlats.has(item.platform)) score += 3;
        for (const g of item.genres || []) {
          if (myGenres.has(String(g).toLowerCase())) score += 2;
        }
        return { item, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((x) => x.item);
  }, [catalog, media.id, media.type, media.platform, media.platforms, media.genres, isAnime]);

  const handleShare = async () => {
    const text = `Regarde "${media.title}" sur Koda !`;
    try {
      if (navigator.share) {
        await navigator.share({ title: media.title, text });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setShareToast('Lien copié !');
        setTimeout(() => setShareToast(''), 2200);
      }
    } catch {}
  };

  const handlePlayClick = () => {
    const enriched: MediaItem = {
      ...media,
      platform: activePlatform || media.platform,
      platforms:
        overview?.platforms && overview.platforms.length > 0
          ? overview.platforms
          : media.platforms,
      imdbRating: imdbVal,
      director: cleanDirector || media.director,
      writers: cleanWriters || media.writers,
      trailerKey: trailerKey || media.trailerKey,
      synopsis: synopsisText || media.synopsis,
    };
    onPlay(enriched);
  };

  const seasonsCount = Array.isArray(media.seasons) ? media.seasons.length : 0;
  const totalEpisodesCount = Array.isArray(media.seasons)
    ? media.seasons.reduce((acc, s) => acc + (s?.episodes?.length || 0), 0)
    : 0;

  return (
    <div
      className="w-full min-h-screen max-w-6xl mx-auto text-white select-none pb-24 bg-[#0B0D12]"
    >
      {/* HERO COVER BACKDROP WITH KODA THEME GRADIENT */}
      <div className="relative w-full h-[320px] overflow-hidden bg-[#121622]">
        <img
          src={heroImage}
          alt={media.title}
          decoding="async"
          onError={(e) => {
            const img = e.currentTarget;
            const fallbackPoster = optimizeImageUrl(media.poster, 'poster');
            if (fallbackPoster && img.src !== fallbackPoster) img.src = fallbackPoster;
          }}
          className="w-full h-full object-cover object-top"
        />

        {/* Consistent Koda dark fade into #0B0D12 without color flashing */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(11,13,18,0.45) 0%, rgba(11,13,18,0.10) 38%, rgba(11,13,18,0.78) 76%, #0B0D12 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, rgba(11,13,18,0.12) 0%, rgba(11,13,18,0) 45%, rgba(11,13,18,0.55) 100%)',
          }}
        />

        {/* Top Floating Controls */}
        <div className="absolute top-3 inset-x-3.5 flex items-center justify-between z-20">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65 flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer"
            aria-label="Retour"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65 flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer"
              aria-label="Rechercher"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(media)}
              className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65 flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer"
              aria-label="Favoris"
            >
              <Heart
                className={`w-4 h-4 transition-colors ${
                  isFavorite ? 'fill-red-500 text-red-500' : 'text-white'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md hover:bg-black/65 flex items-center justify-center text-white active:scale-95 transition-all cursor-pointer"
              aria-label="Partager"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {shareToast && (
          <div className="absolute top-14 right-4 z-30 px-3 py-1 rounded-full bg-emerald-500 text-black text-[11px] font-bold shadow-lg">
            {shareToast}
          </div>
        )}
      </div>

      {/* MAIN CONTENT BODY */}
      <div className="px-4 -mt-10 relative z-10">
        {/* Title */}
        <h1 className="text-[26px] font-extrabold text-white leading-[1.12] tracking-tight drop-shadow-md">
          {media.title}
        </h1>

        {/* Compact Metadata Row */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] text-white/85 mt-2">
          <span className="px-1.5 py-[1px] rounded border border-sky-400/75 text-sky-300 text-[10px] font-bold leading-none">
            {ageLabel}
          </span>
          <span>•</span>
          <span>{runtimeLabel}</span>
          {(media.genres || []).length > 0 && (
            <>
              <span>•</span>
              <span className="text-white/90 truncate max-w-[190px]">
                {media.genres.slice(0, 3).join(', ')}
              </span>
            </>
          )}
          <span>•</span>
          <span className="text-sky-300 font-semibold">{typeLabel}</span>
          <span className="text-amber-400 font-black ml-0.5">
            {String(media.quality || '').toLowerCase().includes('4k') ? '4K' : 'HD'}
          </span>
          <span className="bg-[#F5C518] text-black font-black text-[9.5px] px-1.5 py-[1px] rounded-[3px] leading-none ml-0.5">
            IMDb
          </span>
          <span className="font-bold text-white/95">
            {Number(imdbVal).toFixed(1).replace('.', ',')}
          </span>
          {activePlatform && <PlatformMiniBadge platformId={activePlatform} className="ml-0.5" />}
        </div>

        {/* Two Pure White CTA Buttons (Capture 2-4 exact layout) */}
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={handlePlayClick}
            className="flex-1 h-12 rounded-xl bg-white hover:bg-slate-100 text-black font-black text-[13.5px] tracking-wide flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-black text-black" />
            <span>PLAY</span>
          </button>

          <button
            type="button"
            onClick={handleOpenTrailer}
            className="flex-1 h-12 rounded-xl bg-white hover:bg-slate-100 text-black font-extrabold text-[13.5px] flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-all cursor-pointer"
          >
            <Film className="w-4 h-4 text-black" />
            <span>Trailer</span>
          </button>
        </div>

        {/* Synopsis */}
        <div className="mt-6">
          <p
            className={`text-[13.5px] leading-[1.48] text-white/90 ${
              isSynopsisExpanded ? '' : 'line-clamp-3'
            }`}
          >
            {synopsisText}
          </p>
          {synopsisText.length > 135 && (
            <button
              type="button"
              onClick={() => setIsSynopsisExpanded((p) => !p)}
              className="text-sky-400 text-[12px] font-bold mt-0.5 cursor-pointer"
            >
              {isSynopsisExpanded ? 'Moins' : 'Plus'}
            </button>
          )}
        </div>

        {/* Director / Writers / Seasons Credits Grid */}
        {(cleanDirector || cleanWriters || seasonsCount > 0) && (
          <div className="mt-4 grid grid-cols-[105px_1fr] gap-y-1.5 text-[12px]">
            {cleanDirector && (
              <>
                <span className="text-[10.5px] font-bold tracking-wider uppercase text-white/55 self-center">
                  DIRECTOR
                </span>
                <span className="text-white/90 font-medium">{cleanDirector}</span>
              </>
            )}
            {cleanWriters && (
              <>
                <span className="text-[10.5px] font-bold tracking-wider uppercase text-white/55 self-center">
                  WRITTEN BY
                </span>
                <span className="text-white/90 font-medium">{cleanWriters}</span>
              </>
            )}
            {seasonsCount > 0 && (
              <>
                <span className="text-[10.5px] font-bold tracking-wider uppercase text-white/55 self-center">
                  SAISONS
                </span>
                <span className="text-emerald-300 font-semibold">
                  {seasonsCount} Saison{seasonsCount > 1 ? 's' : ''}
                  {totalEpisodesCount > 0 ? ` • ${totalEpisodesCount} Épisodes` : ''}
                </span>
              </>
            )}
          </div>
        )}

        {/* CAST Horizontal Circular Portraits Slider */}
        {(castList.length > 0 || isLoadingMeta) && (
          <div className="mt-6">
            <h2 className="text-[11px] font-black tracking-wider text-white/90 uppercase mb-3">
              CAST
            </h2>
            {castList.length === 0 && isLoadingMeta ? (
              <div className="flex gap-4 overflow-hidden">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="w-[88px] shrink-0 flex flex-col items-center animate-pulse">
                    <div className="w-[84px] h-[84px] rounded-full bg-white/10" />
                    <div className="w-16 h-2.5 rounded bg-white/10 mt-2" />
                    <div className="w-12 h-2 rounded bg-white/10 mt-1" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                {castList.map((actor, idx) => {
                  const initials = actor.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('');
                  const optimizedPortrait = optimizeImageUrl(actor.photoUrl, 'avatar');
                  return (
                    <div key={`${actor.name}-${idx}`} className="w-[90px] shrink-0 text-center">
                      <ProgressiveImage
                        src={optimizedPortrait}
                        alt={actor.name}
                        priority={idx < 4}
                        containerClassName="relative w-[84px] h-[84px] mx-auto rounded-full overflow-hidden bg-white/10 ring-1 ring-white/15 shadow-lg flex items-center justify-center"
                        className="w-full h-full object-cover object-top"
                        fallback={
                          <span className="text-lg font-black text-white/75 tracking-wider">
                            {initials || '?'}
                          </span>
                        }
                      />
                      <p className="mt-2 text-[12px] font-semibold text-white line-clamp-2 leading-tight">
                        {actor.name}
                      </p>
                      {actor.character && (
                        <p className="mt-0.5 text-[10.5px] text-white/60 line-clamp-1">
                          {actor.character}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SIMILAR TITLES 3x3 Grid (at least 9 items when available) */}
        {similarItems.length > 0 && (
          <div className="mt-6">
            <h2 className="text-[11px] font-black tracking-wider text-white/90 uppercase mb-3">
              {isAnime ? 'ANIMÉS SIMILAIRES' : media.type === 'series' ? 'SÉRIES SIMILAIRES' : 'FILMS SIMILAIRES'}
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {similarItems.map((sim, idx) => (
                <div
                  key={sim.id}
                  onClick={() => onSelectSimilar(sim)}
                  className="cursor-pointer group active:scale-95 transition-transform"
                >
                  <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#101622] border border-white/10 shadow-md">
                    <ProgressiveImage
                      src={optimizeImageUrl(sim.poster, 'poster')}
                      alt={sim.title}
                      priority={idx < 3}
                      containerClassName="relative w-full h-full overflow-hidden bg-[#101622]"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {sim.platform && (
                      <PlatformMiniBadge
                        platformId={sim.platform}
                        className="absolute top-1.5 left-1.5 z-10 pointer-events-none"
                      />
                    )}
                    <div className="absolute bottom-1.5 left-1.5 flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-amber-300">
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                      <span>
                        {typeof sim.imdbRating === 'number'
                          ? sim.imdbRating.toFixed(1)
                          : typeof sim.rating === 'number'
                            ? sim.rating.toFixed(1)
                            : '8.4'}
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] font-bold text-white line-clamp-1 mt-1 leading-tight">
                    {sim.title}
                  </p>
                  <p className="text-[9.5px] text-white/60 line-clamp-1 leading-tight">
                    {sim.genres?.find((g) => g && !/^(vf|vostfr|hd|4k|streaming)$/i.test(g.trim())) ||
                      (sim.category === 'anime' ? 'Animé' : sim.type === 'series' ? 'Série' : 'Film')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* TRAILER MODAL OVERLAY */}
      {isTrailerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setIsTrailerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#10141f] border border-white/15 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Bande-annonce officielle
                </p>
                <h3 className="text-sm font-bold text-white truncate">{media.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTrailerOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {trailerKey ? (
              <div>
                <div className="aspect-video w-full bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${encodeURIComponent(trailerKey)}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
                    title={`Trailer ${media.title}`}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
                <div className="px-4 py-2.5 bg-black/40 border-t border-white/10 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 truncate">Lecture intégrée YouTube</span>
                  <a
                    href={`https://www.youtube.com/watch?v=${encodeURIComponent(trailerKey)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-400 font-bold hover:underline shrink-0"
                  >
                    Ouvrir sur YouTube
                  </a>
                </div>
              </div>
            ) : isLoadingTrailer || isLoadingMeta ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs text-slate-300 font-medium">
                  Recherche de la bande-annonce...
                </p>
              </div>
            ) : (
              <div className="p-6 text-center space-y-3">
                <Film className="w-10 h-10 text-slate-500 mx-auto" />
                <p className="text-xs text-slate-300">
                  Bande-annonce YouTube non trouvée pour « {media.title} ».
                </p>
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${media.title} ${media.year || ''} bande annonce trailer`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-black text-xs font-extrabold"
                >
                  Rechercher sur YouTube
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
