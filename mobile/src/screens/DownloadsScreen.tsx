import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  ArrowLeft,
  DownloadCloud,
  Play,
  Trash2,
  CheckCircle2,
  Loader2,
  Crown,
  X,
  HardDrive,
} from 'lucide-react';
import { MediaItem } from '../types';
import {
  OfflineDownloadItem,
  getOfflineDownloads,
  removeOfflineDownload,
  formatFileSize,
} from '../services/downloadsDb';
import {
  ActiveDownloadItem,
  subscribeActiveDownloads,
  cancelActiveDownload,
  deleteNativeDownload,
} from '../services/videoDownloader';
import { playWithNativeExoPlayer } from '../services/nativeVideoPlayer';

interface DownloadsScreenProps {
  isVip: boolean;
  catalog: MediaItem[];
  onOpenVip: () => void;
  onSelectMedia: (item: MediaItem) => void;
  onBack?: () => void;
  showToast: (msg: string) => void;
}

export const DownloadsScreen: React.FC<DownloadsScreenProps> = ({
  isVip,
  catalog,
  onOpenVip,
  onSelectMedia,
  onBack,
  showToast,
}) => {
  const [activeDownloads, setActiveDownloads] = useState<ActiveDownloadItem[]>([]);
  const [completedDownloads, setCompletedDownloads] = useState<OfflineDownloadItem[]>(() =>
    getOfflineDownloads()
  );

  useEffect(() => {
    const unsub = subscribeActiveDownloads((list) => {
      setActiveDownloads(list);
      setCompletedDownloads(getOfflineDownloads());
    });
    return unsub;
  }, []);

  const handlePlayOffline = async (dl: OfflineDownloadItem) => {
    if (Capacitor.isNativePlatform() && dl.localUri) {
      await playWithNativeExoPlayer({
        url: dl.localUri,
        title: dl.title,
        subtitle: dl.episodeTitle,
      }).catch(() => {
        showToast('Impossible d’ouvrir le fichier vidéo local.');
      });
      return;
    }
    const match = catalog.find((c) => c.id === dl.mediaId);
    if (match) {
      onSelectMedia(match);
    } else {
      showToast('Lecture directe hors-ligne disponible dans l’application Android.');
    }
  };

  const handleDeleteCompleted = async (dl: OfflineDownloadItem, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteNativeDownload(dl.filePath, dl.publicUri);
    setCompletedDownloads(removeOfflineDownload(dl.id));
    showToast(`"${dl.title}" supprimé de vos téléchargements.`);
  };

  const totalBytes = completedDownloads.reduce((acc, d) => acc + (d.sizeBytes || 0), 0);

  return (
    <div className="w-full min-h-screen px-3.5 pt-4 pb-28 max-w-6xl mx-auto select-none bg-black text-white">
      {onBack && (
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour</span>
          </button>
        </div>
      )}

      {/* En-tête */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <DownloadCloud className="w-5 h-5 text-emerald-400" />
            <span>Téléchargements</span>
          </h1>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Vos films & séries hors-ligne dans l’application
          </p>
        </div>

        {completedDownloads.length > 0 && (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#121824] border border-white/10 text-[10px] font-bold text-slate-300">
            <HardDrive className="w-3 h-3 text-emerald-400" />
            <span>{formatFileSize(totalBytes)}</span>
          </div>
        )}
      </div>

      {/* Bannière Quota Gratuit (2 max) vs VIP Illimité */}
      {!isVip && (
        <div
          onClick={onOpenVip}
          className="mb-4 p-3 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-transparent border border-amber-400/30 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-black flex items-center justify-center shrink-0">
              <Crown className="w-4.5 h-4.5 fill-current" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-300 truncate">
                Gratuit : {Math.min(2, completedDownloads.length + activeDownloads.length)} / 2 téléchargements
              </p>
              <p className="text-[10px] text-slate-300 truncate">
                Passez VIP pour des téléchargements illimités !
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-black text-[10px] font-black shrink-0">
            VIP Illimité
          </span>
        </div>
      )}

      {/* Téléchargements en cours */}
      {activeDownloads.length > 0 && (
        <div className="mb-5 space-y-2.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>En cours ({activeDownloads.length})</span>
          </h2>

          {activeDownloads.map((dl) => (
            <div
              key={dl.id}
              className="p-2.5 rounded-xl bg-[#101624] border border-amber-400/25 flex items-center gap-3"
            >
              <div className="relative w-16 aspect-video rounded-lg overflow-hidden shrink-0 bg-slate-800">
                <img
                  src={dl.backdrop || dl.poster}
                  alt={dl.title}
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-white truncate">
                  {dl.title}
                  {dl.episodeTitle ? ` (${dl.episodeTitle})` : ''}
                </h4>
                <div className="flex items-center justify-between text-[10px] text-amber-300 font-bold mt-1">
                  <span>
                    {dl.status === 'resolving' ? 'Récupération source...' : 'Téléchargement...'}
                  </span>
                  <span>{dl.progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${Math.max(5, dl.progress)}%` }}
                  />
                </div>
              </div>

              <button
                onClick={() => cancelActiveDownload(dl.id)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                title="Annuler"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Statut Hors-ligne */}
      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center gap-2 mb-3">
        <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
        <span>Mode Hors-ligne • Enregistré dans Téléchargements/Koda</span>
      </div>

      {/* Liste des vidéos téléchargées */}
      {completedDownloads.length === 0 && activeDownloads.length === 0 ? (
        <div className="py-12 text-center bg-[#0d111a] rounded-2xl border border-white/5 px-4">
          <DownloadCloud className="w-10 h-10 text-slate-600 mx-auto mb-2.5" />
          <p className="text-sm font-bold text-slate-300">Aucun téléchargement hors-ligne</p>
          <p className="text-xs text-slate-500 mt-1">
            Ouvrez un film ou un épisode de série et appuyez sur « Télécharger » pour le retrouver ici et le lire sans connexion.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {completedDownloads.map((dl) => (
            <div
              key={dl.id}
              onClick={() => handlePlayOffline(dl)}
              className="flex items-center gap-3 p-2.5 rounded-xl bg-[#10141f] border border-white/5 cursor-pointer hover:bg-[#182030] transition-colors"
            >
              <div className="relative w-16 aspect-video rounded-lg overflow-hidden flex-shrink-0 bg-slate-800">
                <img
                  src={dl.backdrop || dl.poster}
                  alt={dl.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-white truncate">
                  {dl.title}
                  {dl.episodeTitle ? ` (${dl.episodeTitle})` : ''}
                </h4>
                <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                  {dl.publicUri ? 'Téléchargements/Koda' : 'Fichier local'} • {formatFileSize(dl.sizeBytes)}
                </p>
              </div>
              <button
                onClick={(e) => handleDeleteCompleted(dl, e)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors flex-shrink-0"
                title="Supprimer du téléphone"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <div className="w-7 h-7 rounded-full bg-emerald-400 text-black flex items-center justify-center flex-shrink-0">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
