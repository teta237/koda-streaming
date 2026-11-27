import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Play,
  Plus,
  Check,
  ThumbsUp,
  ThumbsDown,
  Share2,
  ArrowLeft,
  Tv,
  Server,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { MediaItem, Episode, ServerSource } from '../types/streaming';
import { CustomPlayer } from './CustomPlayer';

interface MediaDetailModalProps {
  media: MediaItem;
  initialEpisode?: Episode;
  onClose: () => void;
  onPlay: (media: MediaItem, episode?: Episode, server?: ServerSource) => void;
  onToggleMyList: (id: string) => void;
  isInMyList: (id: string) => boolean;
  onSelectSimilar: (media: MediaItem) => void;
  similarItems: MediaItem[];
}

export const MediaDetailModal: React.FC<MediaDetailModalProps> = ({
  media,
  initialEpisode,
  onClose,
  onPlay,
  onToggleMyList,
  isInMyList,
  onSelectSimilar,
  similarItems,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(() => {
    if (initialEpisode?.seasonNumber && media.seasons) {
      const idx = media.seasons.findIndex(s => s.seasonNumber === initialEpisode.seasonNumber);
      return idx !== -1 ? idx : 0;
    }
    return 0;
  });
  const [selectedEpisode, setSelectedEpisode] = useState<Episode | undefined>(() => {
    if (initialEpisode) {
      const sNum = initialEpisode.seasonNumber || (media.seasons?.[0]?.seasonNumber || 1);
      return { ...initialEpisode, seasonNumber: sNum };
    }
    const firstEp = media.seasons?.[0]?.episodes?.[0];
    if (firstEp) {
      return { ...firstEp, seasonNumber: media.seasons?.[0]?.seasonNumber || 1 };
    }
    return undefined;
  });
  const [showTrailerModal, setShowTrailerModal] = useState(false);

  // User Reactions (Likes / Dislikes)
  const [userReaction, setUserReaction] = useState<'like' | 'dislike' | null>(null);
  const [likesCount, setLikesCount] = useState(() => Math.floor((media.rating || 8.6) * 115) + 32);
  const [dislikesCount, setDislikesCount] = useState(() => Math.max(2, Math.floor((10 - (media.rating || 8.6)) * 12)));
  const [copiedToast, setCopiedToast] = useState(false);

  // Reset scroll and episode selection when media or initialEpisode changes
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (initialEpisode) {
      const sNum = initialEpisode.seasonNumber || (media.seasons?.[0]?.seasonNumber || 1);
      const sIdx = media.seasons ? media.seasons.findIndex(s => s.seasonNumber === sNum) : 0;
      setSelectedSeasonIdx(sIdx !== -1 ? sIdx : 0);
      setSelectedEpisode({ ...initialEpisode, seasonNumber: sNum });
    } else {
      const firstEp = media.seasons?.[0]?.episodes?.[0];
      setSelectedEpisode(firstEp ? { ...firstEp, seasonNumber: media.seasons?.[0]?.seasonNumber || 1 } : undefined);
      setSelectedSeasonIdx(0);
    }
    setShowTrailerModal(false);
  }, [media.id, initialEpisode?.id, initialEpisode?.seasonNumber, initialEpisode?.episodeNumber]);

  const inList = isInMyList(media.id);
  const seasons = media.seasons || [];
  const currentSeason = seasons[selectedSeasonIdx];

  const availableServers = useMemo(() => {
    const raw = selectedEpisode?.servers && selectedEpisode.servers.length > 0
      ? selectedEpisode.servers
      : (media.servers || []);
    return raw;
  }, [selectedEpisode?.servers, media.servers]);

  const [selectedServer, setSelectedServer] = useState<ServerSource | undefined>(() => {
    return availableServers.length > 0 ? availableServers[0] : undefined;
  });

  useEffect(() => {
    if (availableServers.length > 0) {
      setSelectedServer(availableServers[0]);
    } else {
      setSelectedServer(undefined);
    }
  }, [selectedEpisode?.id, media.id, availableServers]);

  const handleSwitchSeason = (seasonIdx: number) => {
    setSelectedSeasonIdx(seasonIdx);
    const targetSeason = seasons[seasonIdx];
    if (targetSeason && targetSeason.episodes && targetSeason.episodes.length > 0) {
      const firstEp = {
        ...targetSeason.episodes[0],
        seasonNumber: targetSeason.seasonNumber
      };
      setSelectedEpisode(firstEp);
    }
  };

  const handleSelectEpisode = (ep: Episode) => {
    const currentSNum = seasons[selectedSeasonIdx]?.seasonNumber || 1;
    const epWithSeason = {
      ...ep,
      seasonNumber: currentSNum
    };
    setSelectedEpisode(epWithSeason);
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNextEpisode = () => {
    if (media.seasons && media.seasons.length > 0) {
      const currentEp = selectedEpisode || media.seasons[0]?.episodes?.[0];
      if (!currentEp) return;

      for (let sIdx = 0; sIdx < media.seasons.length; sIdx++) {
        const season = media.seasons[sIdx];
        const epIdx = season.episodes.findIndex(
          ep => ep.id === currentEp.id || ep.episodeNumber === currentEp.episodeNumber
        );
        if (epIdx !== -1) {
          if (epIdx + 1 < season.episodes.length) {
            setSelectedEpisode({
              ...season.episodes[epIdx + 1],
              seasonNumber: season.seasonNumber
            });
            return;
          } else if (sIdx + 1 < media.seasons.length) {
            const nextSeason = media.seasons[sIdx + 1];
            if (nextSeason.episodes && nextSeason.episodes.length > 0) {
              setSelectedSeasonIdx(sIdx + 1);
              setSelectedEpisode({
                ...nextSeason.episodes[0],
                seasonNumber: nextSeason.seasonNumber
              });
              return;
            }
          }
        }
      }
    }
  };

  const handleReaction = (type: 'like' | 'dislike') => {
    if (userReaction === type) {
      setUserReaction(null);
      if (type === 'like') setLikesCount(c => c - 1);
      if (type === 'dislike') setDislikesCount(c => c - 1);
    } else {
      if (userReaction === 'like') setLikesCount(c => c - 1);
      if (userReaction === 'dislike') setDislikesCount(c => c - 1);
      setUserReaction(type);
      if (type === 'like') setLikesCount(c => c + 1);
      if (type === 'dislike') setDislikesCount(c => c + 1);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2500);
  };

  // Rating score for circular SVG gauge
  const ratingScore = media.rating || 8.6;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#08090d] text-zinc-100 overflow-y-auto selection:bg-orange-500 selection:text-white"
    >
      {/* Toast Share Notification */}
      {copiedToast && (
        <div className="fixed top-6 right-6 z-50 px-4 py-2 rounded-xl bg-orange-600 text-white font-semibold text-xs shadow-2xl animate-bounce flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>Lien copié dans le presse-papier !</span>
        </div>
      )}

      {/* TOP FLOATING NAVIGATION BAR */}
      <nav className="sticky top-0 z-40 bg-[#0b0c10]/95 backdrop-blur-md border-b border-zinc-800/80 px-4 sm:px-8 py-3 flex items-center justify-between">
        {/* Left: Back button & Breadcrumbs */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 hover:text-white font-medium text-xs sm:text-sm border border-white/10 transition-all cursor-pointer"
            title="Retour au catalogue"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Retour au catalogue</span>
          </button>

          <div className="hidden md:flex items-center gap-2 text-xs text-zinc-400">
            <span>Accueil</span>
            <span>›</span>
            <span>{media.type === 'series' ? 'Séries' : 'Films'}</span>
            <span>›</span>
            <span className="text-white font-medium line-clamp-1 max-w-[200px]">{media.title}</span>
          </div>
        </div>

        {/* Right: Actions & Close */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => onToggleMyList(media.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              inList
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-400 hover:bg-emerald-900/60'
                : 'bg-zinc-800/80 border-white/10 text-zinc-200 hover:bg-zinc-700 hover:text-white'
            }`}
          >
            {inList ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{inList ? 'Dans ma liste' : 'Ma Liste'}</span>
          </button>

          <button
            onClick={handleShare}
            className="p-2 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/10 transition-all cursor-pointer"
            title="Partager"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-zinc-800/80 hover:bg-red-600/80 text-zinc-300 hover:text-white border border-white/10 transition-all cursor-pointer"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* 1. TOP VIDEO PLAYER VIEWPORT (Our exact CustomPlayer, embedded & clean) */}
      {/* ===================================================================== */}
      <div className="w-full max-w-6xl mx-auto px-0 sm:px-6 pt-0 sm:pt-6 space-y-3">
        <div className="relative aspect-video w-full bg-black rounded-none sm:rounded-2xl overflow-hidden shadow-2xl border-y sm:border border-zinc-800/90">
          <CustomPlayer
            key={`${media.id}-s${currentSeason?.seasonNumber || selectedSeasonIdx + 1}-e${selectedEpisode?.episodeNumber || 1}-${selectedEpisode?.id || ''}-srv-${selectedServer?.id || 'default'}`}
            media={{
              ...media,
              servers: selectedServer ? [selectedServer, ...availableServers.filter(s => s.id !== selectedServer.id)] : availableServers
            }}
            initialEpisode={selectedEpisode}
            isEmbedded={true}
            onNextEpisode={handleNextEpisode}
          />
        </div>

        {/* 1.1 PROMINENT MULTI-SERVER SELECTION BAR */}
        {availableServers.length > 0 && (
          <div className="px-3 sm:px-0">
            <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-zinc-900/95 border border-zinc-800/90 shadow-2xl flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                  <Server className="w-4 h-4 text-red-500" />
                  <span>SERVEURS VIDÉO & LECTEURS ({availableServers.length})</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <span className="hidden sm:inline">Changez de serveur si un lecteur est lent ou indisponible</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 font-semibold text-[10px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Haute Disponibilité
                  </span>
                </div>
              </div>

              {/* Server Buttons List */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {availableServers.map((srv, sIdx) => {
                  const isSelected = selectedServer?.id === srv.id || (!selectedServer && sIdx === 0);
                  const isVF = (srv.language || '').toUpperCase().includes('VF') && !(srv.language || '').toUpperCase().includes('VOSTFR');
                  const isVOSTFR = (srv.language || '').toUpperCase().includes('VOSTFR');

                  return (
                    <button
                      key={srv.id || sIdx}
                      onClick={() => setSelectedServer(srv)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 border ${
                        isSelected
                          ? 'bg-red-600/20 border-red-500 text-white shadow-lg ring-1 ring-red-500/50 scale-[1.02]'
                          : 'bg-zinc-800/80 hover:bg-zinc-700/80 border-white/5 text-zinc-300 hover:text-white hover:border-white/20'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-red-500 animate-pulse ring-2 ring-red-400/40' : 'bg-emerald-400'}`} />
                      <div className="text-left">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{srv.name || `Serveur ${sIdx + 1}`}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
                            isVOSTFR ? 'bg-sky-500/20 text-sky-400' : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {srv.language || 'VF'}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-400 font-mono">
                          {srv.quality || '1080p FHD'} {srv.pingMs ? `• ${srv.pingMs}ms` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 2. MOVIE DETAILS SECTION (NO SERVER BAR AT BOTTOM, PURE DESCRIPTION)  */}
      {/* ===================================================================== */}
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: POSTER & BANDE ANNONCE BUTTON */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col items-center lg:items-stretch gap-3">
            {/* Poster with badges */}
            <div className="relative aspect-[2/3] w-56 sm:w-64 lg:w-full rounded-xl overflow-hidden shadow-2xl border border-white/10 bg-zinc-900 group">
              <img
                src={media.poster}
                alt={media.title}
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />

              {/* Provider Badge */}
              <div className="absolute top-2.5 left-2.5 z-10">
                <span className="px-2 py-0.5 rounded bg-black/85 backdrop-blur-md text-[10px] font-bold text-white border border-white/20 shadow-md flex items-center gap-1">
                  🍎 tv+
                </span>
              </div>

              {/* Top-Right Badges (VF+VOSTFR & HD) */}
              <div className="absolute top-2.5 right-2.5 z-10 flex flex-col gap-1 items-end">
                <span className="px-2 py-0.5 rounded bg-black/85 backdrop-blur-md text-[10px] font-bold text-amber-300 border border-amber-400/30 shadow-md">
                  VF+VOSTFR
                </span>
                <span className="px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-md text-[9px] font-bold text-zinc-100 border border-white/20 shadow-md">
                  HD
                </span>
              </div>
            </div>

            {/* BANDE ANNONCE BUTTON (Dark with Orange Play Triangle) */}
            <button
              onClick={() => setShowTrailerModal(true)}
              className="w-56 sm:w-64 lg:w-full py-3 px-4 rounded-lg font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-xl border border-white/10 bg-[#181a22] hover:bg-[#232634] text-white hover:border-orange-500/40 transition-all cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4">
                <polygon points="5 3 19 12 5 21 5 3" className="fill-orange-500" />
              </svg>
              <span>Bande Annonce</span>
            </button>
          </div>

          {/* RIGHT COLUMN: TITLE, RATINGS, SYNOPSIS & 2-COL METADATA */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            {/* Top Row: Title + Rating / Reaction Widget */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                {/* Title and Year (e.g. Mayday - 2026) */}
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  {media.title} <span className="text-zinc-400 font-light">- {media.year}</span>
                </h1>

                {/* Subtitle Line: [-12] - Genres - Duration */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-2.5 text-xs text-zinc-300">
                  <span className="px-1.5 py-0.5 rounded border border-zinc-500 text-[11px] font-semibold text-zinc-300">
                    {media.ageLimit || '-12'}
                  </span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-300">{(media.genres || ['Action']).join(', ')}</span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-300">{media.duration}</span>
                </div>
              </div>

              {/* REACTION & RATING WIDGET (Exact Match with user capture!) */}
              <div className="flex items-center gap-3 shrink-0 self-start">
                {/* Green Thumbs-up button */}
                <button
                  onClick={() => handleReaction('like')}
                  className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${
                    userReaction === 'like'
                      ? 'border-emerald-400 bg-emerald-900/60 text-emerald-300 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.5)]'
                      : 'border-emerald-500/70 bg-emerald-950/40 hover:bg-emerald-900/40 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:scale-105'
                  }`}
                  title="J'aime ce film"
                >
                  <ThumbsUp className="w-5 h-5 fill-current" />
                </button>

                {/* Circular Rating Widget (8.6 Moyenne) */}
                <div className="relative w-14 h-14 rounded-full bg-zinc-900 border-2 border-zinc-700 flex flex-col items-center justify-center text-center shadow-lg">
                  {/* Circular SVG Gauge */}
                  <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle
                      cx="26"
                      cy="26"
                      r="22"
                      className="stroke-zinc-800 fill-none"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="26"
                      cy="26"
                      r="22"
                      className="stroke-orange-500 fill-none"
                      strokeWidth="2.5"
                      strokeDasharray="138"
                      strokeDashoffset={138 - (ratingScore / 10) * 138}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="text-base font-extrabold text-white leading-none z-10">
                    {ratingScore.toFixed(1)}
                  </span>
                  <span className="text-[8px] uppercase tracking-wider text-zinc-400 mt-0.5 z-10">
                    Moyenne
                  </span>
                </div>

                {/* Red/Orange Thumbs-down button */}
                <button
                  onClick={() => handleReaction('dislike')}
                  className={`w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${
                    userReaction === 'dislike'
                      ? 'border-orange-400 bg-orange-900/60 text-orange-300 scale-105 shadow-[0_0_20px_rgba(249,115,22,0.5)]'
                      : 'border-orange-500/60 bg-orange-950/30 hover:bg-orange-900/40 text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.2)] hover:scale-105'
                  }`}
                  title="Je n'aime pas"
                >
                  <ThumbsDown className="w-5 h-5 fill-current" />
                </button>
              </div>
            </div>

            {/* Synopsis in Italic (Exact format from capture) */}
            <p className="italic text-zinc-200 text-sm sm:text-base leading-relaxed my-4 font-light">
              {media.synopsis}
            </p>

            {/* TWO-COLUMN METADATA TABLE (Matching capture columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs text-zinc-300 pt-3 border-t border-zinc-800/80">
              {/* Column 1 */}
              <div className="space-y-2">
                <p>
                  <span className="font-bold text-white">Titre Original:</span>{' '}
                  <span className="text-zinc-300">{media.originalTitle || media.title}</span>
                </p>
                <p>
                  <span className="font-bold text-white">Genre:</span>{' '}
                  <span className="text-amber-400">{media.genres.join(', ')}</span>
                </p>
                <p>
                  <span className="font-bold text-white">Réalisateur:</span>{' '}
                  <span className="text-zinc-300">{media.director || 'Jonathan Goldstein'}</span>
                </p>
                <p className="line-clamp-2">
                  <span className="font-bold text-white">Acteurs:</span>{' '}
                  <span className="text-zinc-300">{media.cast?.join(', ') || 'Ryan Reynolds, Kenneth Branagh, Maria Bakalova'}</span>
                </p>
              </div>

              {/* Column 2 */}
              <div className="space-y-2">
                <p>
                  <span className="font-bold text-white">Version:</span>{' '}
                  <span className="text-amber-400 font-semibold">{media.languages.join('+')}</span>
                </p>
                <p>
                  <span className="font-bold text-white">Qualité:</span>{' '}
                  <span className="text-sky-400 font-semibold">{media.quality || 'HD'}</span>
                </p>
                <p>
                  <span className="font-bold text-white">Date de sortie:</span>{' '}
                  <span className="text-zinc-300">{media.year}</span>
                </p>
                <p>
                  <span className="font-bold text-white">Langue d'origine:</span>{' '}
                  <span className="text-zinc-300">
                    {media.languages.includes('VF') ? 'Français' : 'Anglais'}
                  </span>
                </p>
              </div>
            </div>

            {/* IF SERIES: SEASONS & EPISODES LIST */}
            {seasons.length > 0 && (
              <div className="pt-6 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-base text-white flex items-center gap-2">
                    <Tv className="w-4 h-4 text-orange-400" />
                    Épisodes & Saisons
                  </h3>

                  {seasons.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {seasons.map((s, idx) => (
                        <button
                          key={s.seasonNumber}
                          onClick={() => handleSwitchSeason(idx)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-sm ${
                            selectedSeasonIdx === idx
                              ? 'bg-orange-600 text-white shadow-orange-950 scale-105 ring-2 ring-orange-500/50'
                              : 'bg-zinc-800/90 text-zinc-300 hover:text-white hover:bg-zinc-700'
                          }`}
                        >
                          Saison {s.seasonNumber}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {currentSeason?.episodes.map((ep) => {
                    const isCurrent = selectedEpisode?.id === ep.id;
                    return (
                      <div
                        key={ep.id}
                        onClick={() => handleSelectEpisode(ep)}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-4 cursor-pointer group ${
                          isCurrent
                            ? 'bg-orange-950/30 border-orange-500/50 text-white ring-1 ring-orange-500/40'
                            : 'bg-zinc-900/60 hover:bg-zinc-800 border-white/5 hover:border-orange-500/30 text-zinc-300'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-bold text-sm text-zinc-400 group-hover:text-orange-400 transition-colors w-6">
                            {ep.episodeNumber}
                          </span>
                          <div className="relative w-24 h-14 rounded-lg overflow-hidden shrink-0 shadow bg-zinc-800">
                            <img
                              src={ep.thumbnail}
                              alt={ep.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <Play className="w-5 h-5 fill-orange-500 text-orange-500" />
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-white group-hover:text-orange-400 transition-colors truncate">
                              {ep.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 line-clamp-1 mt-0.5">
                              {ep.synopsis}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-mono text-zinc-400">{ep.duration}</span>
                          <div className="text-[10px] text-orange-400 font-semibold mt-1">Lecture ▶</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 3. SIMILAR MOVIES SECTION ("en base de la description, il ya des film similaires") */}
        {/* ===================================================================== */}
        {similarItems.length > 0 && (
          <div className="mt-14 pt-8 border-t border-zinc-800">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-wide flex items-center gap-2">
                <span>Films similaires</span>
                <span className="text-xs font-normal text-zinc-500">
                  (Basés sur vos préférences et genres)
                </span>
              </h2>
            </div>

            {/* Grid of Similar Movies */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4 sm:gap-6">
              {similarItems.slice(0, 8).map((sim) => (
                <div
                  key={sim.id}
                  onClick={() => onSelectSimilar(sim)}
                  className="group cursor-pointer rounded-xl overflow-hidden bg-zinc-900 border border-white/5 hover:border-orange-500/60 shadow-lg hover:shadow-orange-950/30 transition-all duration-300 hover:scale-[1.03]"
                >
                  {/* Poster Image */}
                  <div className="aspect-[2/3] relative overflow-hidden">
                    <img
                      src={sim.poster}
                      alt={sim.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />

                    {/* Top Audio & Quality Badges */}
                    <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
                      <span className="px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-md text-[9px] font-bold text-amber-300 border border-amber-400/20">
                        {sim.languages.includes('VF') ? 'VF' : 'VOSTFR'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-md text-[9px] font-bold text-white border border-white/10">
                        {sim.quality.includes('4K') ? '4K' : 'HD'}
                      </span>
                    </div>

                    {/* Hover Play Button Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                      <div className="w-12 h-12 rounded-full bg-orange-500/90 text-white flex items-center justify-center shadow-xl transform scale-75 group-hover:scale-100 transition-transform">
                        <Play className="w-5 h-5 fill-current translate-x-0.5" />
                      </div>
                    </div>
                  </div>

                  {/* Card Info */}
                  <div className="p-3">
                    <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-orange-400 transition-colors line-clamp-1">
                      {sim.title}
                    </h3>
                    <div className="flex items-center justify-between text-[10px] text-zinc-400 mt-1">
                      <span>{sim.year}</span>
                      <span className="text-emerald-400 font-semibold">{sim.matchRate}% match</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 4. MODAL BANDE ANNONCE                                                */}
      {/* ===================================================================== */}
      {showTrailerModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-4xl bg-black rounded-2xl overflow-hidden shadow-2xl border border-zinc-800 aspect-video">
            <button
              onClick={() => setShowTrailerModal(false)}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/80 hover:bg-white/20 text-white transition-colors"
              title="Fermer la bande annonce"
            >
              <X className="w-5 h-5" />
            </button>
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${media.trailerYoutubeKey || '8PAy3i9uU0A'}?autoplay=1&rel=0`}
              title={`Bande-annonce - ${media.title}`}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
};
