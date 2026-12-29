import React, { useState, useEffect } from 'react';
import { MediaItem, Episode } from '../types';
import {
  ArrowLeft,
  Search,
  User,
  Play,
  Bookmark,
  Check,
  Share2,
  ChevronRight,
  Unlock,
  Clapperboard,
} from 'lucide-react';
import { ShareDramaModal } from '../components/ShareDramaModal';
import { fetchMediaById } from '../services/api';

interface ShortDramaDetailScreenProps {
  drama: MediaItem;
  onBack: () => void;
  onPlayEpisode: (drama: MediaItem, episodeNumber: number) => void;
  isFavorite: boolean;
  onToggleFavorite: (drama: MediaItem) => void;
  onOpenSearch?: () => void;
  onOpenAccount?: () => void;
  isVip?: boolean;
}

export const ShortDramaDetailScreen: React.FC<ShortDramaDetailScreenProps> = ({
  drama,
  onBack,
  onPlayEpisode,
  isFavorite,
  onToggleFavorite,
  onOpenSearch,
  onOpenAccount,
  isVip = false,
}) => {
  const [isSynopsisExpanded, setIsSynopsisExpanded] = useState<boolean>(false);
  const [selectedRangeIndex, setSelectedRangeIndex] = useState<number>(0);
  const [hydratedDrama, setHydratedDrama] = useState<MediaItem>(drama);
  const activeDrama = hydratedDrama.id === drama.id ? hydratedDrama : drama;

  useEffect(() => {
    setHydratedDrama(drama);
    setSelectedRangeIndex(0);
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (!drama.seasons || drama.seasons.length === 0) {
      let cancelled = false;
      fetchMediaById(drama.id).then((full) => {
        if (!cancelled && full) setHydratedDrama(full);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [drama.id]);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

  // Extract all real episodes from season 1 or fallback to drama.episodesCount
  const rawEpisodes: Episode[] = activeDrama.seasons?.[0]?.episodes || [];
  const totalEpisodesCount = rawEpisodes.length > 0
    ? rawEpisodes.length
    : (activeDrama.episodesCount && activeDrama.episodesCount > 0 ? activeDrama.episodesCount : 30);

  // Show ALL episodes by default, plus optional 30-episode range tabs when > 30
  const CHUNK_SIZE = 30;
  const rangeChunks: { label: string; start: number; end: number }[] = [
    { label: `Tous (${totalEpisodesCount})`, start: 1, end: totalEpisodesCount },
  ];
  if (totalEpisodesCount > CHUNK_SIZE) {
    for (let i = 0; i < totalEpisodesCount; i += CHUNK_SIZE) {
      const start = i + 1;
      const end = Math.min(i + CHUNK_SIZE, totalEpisodesCount);
      rangeChunks.push({ label: `${start}-${end}`, start, end });
    }
  }

  const activeRange = rangeChunks[selectedRangeIndex] || rangeChunks[0] || { label: '1-30', start: 1, end: Math.min(30, totalEpisodesCount) };
  const currentChunkEpisodes = Array.from(
    { length: activeRange.end - activeRange.start + 1 },
    (_, idx) => activeRange.start + idx
  );

  // Stats
  const viewsDisplay = (drama as any).viewsCount || '1.2M';
  const favoritesDisplay = (drama as any).likesCount || '45k';

  // Tags / Tropes
  const tags = [
    'Homme',
    ...(drama.genres || ['Drame', 'Milliardaire', 'Vengeance']),
    'VF (Français)',
  ];

  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  return (
    <div className="relative w-full min-h-screen bg-black text-white pb-24 max-w-6xl mx-auto select-none border-none">
      {/* ── 1. AMBIENT BLURRED BACKDROP ── */}
      <div className="absolute top-0 inset-x-0 h-[420px] overflow-hidden pointer-events-none z-0">
        <img
          src={drama.backdrop || drama.poster}
          alt=""
          className="w-full h-full object-cover object-center blur-2xl opacity-35 scale-125"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/80 to-black" />
      </div>

      {/* ── 2. HEADER TOP BAR (MovieBox branding, NO ReelShort, NO Install bar) ── */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-3.5 py-3 bg-black/60 backdrop-blur-md">
        {/* Left: Back button */}
        <button
          onClick={onBack}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-90 transition-all"
        >
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>

        {/* Center: Koda Logo */}
        <div className="flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-rose-500 via-amber-500 to-cyan-400 flex items-center justify-center shadow-md">
            <span className="text-white text-xs font-black">K</span>
          </div>
          <span className="text-sm font-black tracking-tight text-white">
            Ko<span className="text-rose-400">da</span>
          </span>
        </div>

        {/* Right: Search & Profile */}
        <div className="flex items-center gap-2">
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-90 transition-all"
            >
              <Search className="w-4 h-4 text-slate-200" />
            </button>
          )}
          {onOpenAccount && (
            <button
              onClick={onOpenAccount}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-90 transition-all"
            >
              <User className="w-4 h-4 text-slate-200" />
            </button>
          )}
        </div>
      </header>

      {/* ── 3. POSTER & DRAMA INFO (SCREENSHOT 1 REFERENCE) ── */}
      <div className="relative z-10 px-4 pt-3 flex flex-col items-center text-center">
        {/* Vertical Poster Card with Badge top-right */}
        <div className="relative w-44 sm:w-48 aspect-[9/14] rounded-2xl overflow-hidden shadow-2xl shadow-cyan-950/40 border border-white/10 mb-4">
          <img
            src={drama.poster}
            alt={drama.title}
            className="w-full h-full object-cover"
          />
          {/* Badge haut à droite : VF • VOSTFR ou Doublé */}
          <div className="absolute top-2 right-2 pointer-events-none">
            <span className="px-2 py-0.5 rounded bg-black/85 border border-emerald-400/80 text-emerald-300 font-black text-[9px] tracking-tight shadow-md">
              {drama.language?.includes('VOSTFR') ? 'VOSTFR' : 'VF • VOSTFR'}
            </span>
          </div>
        </div>

        {/* Drama Title */}
        <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-snug max-w-sm mb-1.5">
          {drama.title}
        </h1>

        {/* Views & Favorites stats */}
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-300 mb-4">
          <div className="flex items-center gap-1.5">
            <Play className="w-3.5 h-3.5 fill-current text-slate-300" />
            <span>{viewsDisplay}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 fill-current text-slate-300" />
            <span>{favoritesDisplay}</span>
          </div>
        </div>

        {/* Action Button 1: Big White "Regarder maintenant" */}
        <button
          onClick={() => onPlayEpisode(drama, 1)}
          className="w-full py-3.5 px-6 rounded-full bg-white text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-xl hover:bg-slate-100 active:scale-98 transition-transform mb-3"
        >
          <Play className="w-4 h-4 fill-current ml-0.5" />
          <span>Regarder maintenant</span>
        </button>

        {/* Action Buttons 2 & 3: "Ajouter à ma liste" & "Partager" */}
        <div className="w-full grid grid-cols-2 gap-2.5 mb-4">
          <button
            onClick={() => onToggleFavorite(drama)}
            className={`py-2.5 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 border ${
              isFavorite
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-[#181d27] text-white border-white/10 hover:bg-[#222937]'
            }`}
          >
            {isFavorite ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            <span>{isFavorite ? 'Dans ma liste' : 'Ajouter à ma liste'}</span>
          </button>

          <button
            onClick={handleShare}
            className="py-2.5 px-3 rounded-full bg-[#181d27] hover:bg-[#222937] text-white border border-white/10 text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Partager</span>
          </button>
        </div>

        {/* Synopsis with expandable "... Plus" */}
        <div className="w-full text-left mb-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            {isSynopsisExpanded
              ? drama.synopsis || `${drama.title} est une mini-série dramatique exclusive à suspense et rebondissements intenses.`
              : (drama.synopsis || `${drama.title} est une mini-série dramatique exclusive à suspense et rebondissements intenses.`).slice(0, 115)}
            {drama.synopsis && drama.synopsis.length > 115 && !isSynopsisExpanded && (
              <span
                onClick={() => setIsSynopsisExpanded(true)}
                className="text-white font-black cursor-pointer ml-1 hover:underline"
              >
                ... Plus
              </span>
            )}
            {isSynopsisExpanded && (
              <span
                onClick={() => setIsSynopsisExpanded(false)}
                className="text-cyan-400 font-bold cursor-pointer ml-2 hover:underline"
              >
                Réduire
              </span>
            )}
          </p>
        </div>

        {/* Tags / Tropes Horizontal Pills */}
        <div className="w-full flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 mb-5">
          {tags.map((tag, idx) => (
            <span
              key={idx}
              className="shrink-0 px-3 py-1 rounded-full bg-[#1a1f2c] border border-white/10 text-[11px] font-semibold text-slate-300"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* ── 4. EPISODES GRID SECTION (SCREENSHOT 2 REFERENCE) ── */}
      <section className="px-4 pt-1">
        {/* Sub-header: Range tabs (1-30, 31-55) on left, "Tous les épisodes >" on right */}
        <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
          {/* Range tabs */}
          <div className="flex items-center gap-4">
            {rangeChunks.map((chunk, idx) => (
              <button
                key={chunk.label}
                onClick={() => setSelectedRangeIndex(idx)}
                className={`text-xs font-black transition-colors relative pb-1 ${
                  selectedRangeIndex === idx ? 'text-white' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {chunk.label}
                {selectedRangeIndex === idx && (
                  <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white rounded-full" />
                )}
              </button>
            ))}
          </div>

          {/* All Episodes CTA */}
          <button
            onClick={() => setSelectedRangeIndex(0)}
            className="flex items-center gap-0.5 text-xs font-bold text-slate-400 hover:text-white shrink-0"
          >
            <span>{totalEpisodesCount} épisodes</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 5-Column Grid of Episode Buttons: EP 1, EP 2, ..., EP 25 */}
        <div className="grid grid-cols-5 gap-2">
          {currentChunkEpisodes.map((epNum) => {
            const isUnlockedFromOtherPlatforms = epNum >= 10;
            return (
              <button
                key={epNum}
                onClick={() => onPlayEpisode(drama, epNum)}
                className="relative py-3 rounded-xl flex items-center justify-center font-bold text-xs transition-all active:scale-95 border bg-[#181d27] hover:bg-[#232938] text-white border-white/10 shadow-sm"
              >
                <span>EP {epNum}</span>
                {isUnlockedFromOtherPlatforms && (
                  <Unlock className="w-2.5 h-2.5 text-emerald-400 absolute top-1 right-1" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Share Modal avec aperçu miniature & réseaux sociaux */}
      <ShareDramaModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        drama={drama}
        episodeNumber={1}
      />
    </div>
  );
};
