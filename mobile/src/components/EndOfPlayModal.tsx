import React, { useState, useEffect } from 'react';
import { MediaItem, Episode } from '../types';
import { RotateCcw, Play, CheckCircle, Share2, ThumbsUp, X, Sparkles, ChevronRight } from 'lucide-react';

interface EndOfPlayModalProps {
  media: MediaItem;
  currentEpisode?: Episode;
  nextEpisode?: Episode;
  relatedItems: MediaItem[];
  onReplay: () => void;
  onPlayNext: () => void;
  onSelectMedia: (item: MediaItem) => void;
  onClose: () => void;
}

export const EndOfPlayModal: React.FC<EndOfPlayModalProps> = ({
  media,
  currentEpisode,
  nextEpisode,
  relatedItems,
  onReplay,
  onPlayNext,
  onSelectMedia,
  onClose,
}) => {
  const [countdown, setCountdown] = useState<number>(5);
  const [isAutoPlayCancelled, setIsAutoPlayCancelled] = useState<boolean>(false);

  useEffect(() => {
    if (!nextEpisode || isAutoPlayCancelled) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onPlayNext();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [nextEpisode, isAutoPlayCancelled, onPlayNext]);

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex flex-col justify-between p-5 overflow-y-auto no-scrollbar select-none">
      {/* Header Close */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white">Séance Terminée !</h2>
            <p className="text-[11px] text-slate-400">Bel entraînement aujourd'hui 🏊‍♂️</p>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 active:scale-95 transition-all"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Action Block: Auto-play Next Episode (MovieBox style) */}
      <div className="max-w-md w-full mx-auto my-6 text-center">
        {nextEpisode ? (
          <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-cyan-500/30 shadow-2xl shadow-cyan-500/10">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">
              À suivre
            </span>
            <h3 className="text-base font-extrabold text-white mt-1 mb-2">
              {nextEpisode.title}
            </h3>
            <p className="text-xs text-slate-300 line-clamp-2 mb-4">
              {nextEpisode.synopsis}
            </p>

            {/* Countdown / Play Button */}
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={onPlayNext}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-extrabold text-sm shadow-lg shadow-cyan-500/30 hover:scale-105 active:scale-95 transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {isAutoPlayCancelled
                    ? "Lancer l'épisode"
                    : `Lancer maintenant (${countdown}s)`}
                </span>
              </button>

              {!isAutoPlayCancelled && (
                <button
                  onClick={() => setIsAutoPlayCancelled(true)}
                  className="px-3 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-300"
                >
                  Annuler le compte à rebours
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-white/10">
            <h3 className="text-base font-bold text-white mb-2">
              Vous avez terminé ce cours avec brio !
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Pensez à bien vous étirer et à vous hydrater.
            </p>
            <button
              onClick={onReplay}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs active:scale-95 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Revoir la leçon</span>
            </button>
          </div>
        )}

        {/* Quick action tools */}
        <div className="flex items-center justify-center gap-6 mt-6">
          <button
            onClick={onReplay}
            className="flex flex-col items-center gap-1 text-slate-300 hover:text-white transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-medium">Revoir</span>
          </button>

          <button
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title: media.title, url: window.location.href }).catch(() => {});
              }
            }}
            className="flex flex-col items-center gap-1 text-slate-300 hover:text-white transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-medium">Partager</span>
          </button>
        </div>
      </div>

      {/* Suggested Drills / Related Videos */}
      <div className="w-full max-w-md mx-auto">
        <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5">
          Séances recommandées pour continuer
        </h4>
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2">
          {relatedItems.slice(0, 4).map((item) => (
            <div
              key={item.id}
              onClick={() => onSelectMedia(item)}
              className="flex-shrink-0 w-28 cursor-pointer active:scale-95 transition-transform"
            >
              <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-slate-800 relative">
                <img src={item.poster} alt={item.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-1.5">
                  <p className="text-[10px] font-bold text-white line-clamp-1">{item.title}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
