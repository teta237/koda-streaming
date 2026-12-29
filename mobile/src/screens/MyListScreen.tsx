import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { MediaItem } from '../types';
import { Bookmark, Play, Trash2, Clock, DownloadCloud, Film, CheckCircle2 } from 'lucide-react';
import { MediaPosterCard } from '../components/MediaPosterCard';
import {
  OfflineDownloadItem,
  getOfflineDownloads,
  removeOfflineDownload,
  formatFileSize,
} from '../services/downloadsDb';
import { deleteNativeDownload } from '../services/videoDownloader';
import { playWithNativeExoPlayer } from '../services/nativeVideoPlayer';

interface MyListScreenProps {
  favorites: MediaItem[];
  history: { item: MediaItem; progressPercent: number; timestamp: number }[];
  onSelectMedia: (item: MediaItem) => void;
  onRemoveFavorite: (id: string) => void;
  onClearHistory: () => void;
}

export const MyListScreen: React.FC<MyListScreenProps> = ({
  favorites,
  history,
  onSelectMedia,
  onRemoveFavorite,
  onClearHistory,
}) => {
  const [subTab, setSubTab] = useState<'favorites' | 'history' | 'downloads'>('favorites');
  const [downloads, setDownloads] = useState<OfflineDownloadItem[]>(() => getOfflineDownloads());

  useEffect(() => {
    if (subTab === 'downloads') {
      setDownloads(getOfflineDownloads());
    }
  }, [subTab]);

  const handlePlayOffline = async (dl: OfflineDownloadItem) => {
    if (Capacitor.isNativePlatform() && dl.localUri) {
      await playWithNativeExoPlayer({
        url: dl.localUri,
        title: dl.title,
        subtitle: dl.episodeTitle,
      }).catch(() => {});
      return;
    }
    const match = favorites.find((f) => f.id === dl.mediaId);
    if (match) onSelectMedia(match);
  };

  const handleDeleteOffline = async (dl: OfflineDownloadItem, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteNativeDownload(dl.filePath, dl.publicUri);
    setDownloads(removeOfflineDownload(dl.id));
  };

  return (
    <div className="w-full min-h-screen px-3.5 pt-3 pb-28 max-w-6xl mx-auto select-none bg-black text-white">
      {/* En-tête */}
      <div className="mb-4">
        <h1 className="text-lg font-black text-white">Ma Liste & Bibliothèque</h1>
        <p className="text-[11px] text-slate-400">Vos titres sauvegardés, historique de lecture et téléchargements</p>
      </div>

      {/* Sous-onglets */}
      <div className="flex items-center gap-2 mb-4 border-b border-white/10 pb-2">
        <button
          onClick={() => setSubTab('favorites')}
          className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
            subTab === 'favorites'
              ? 'bg-emerald-400 text-black shadow-md'
              : 'bg-[#121824] text-slate-300 hover:text-white'
          }`}
        >
          Favoris ({favorites.length})
        </button>

        <button
          onClick={() => setSubTab('history')}
          className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
            subTab === 'history'
              ? 'bg-emerald-400 text-black shadow-md'
              : 'bg-[#121824] text-slate-300 hover:text-white'
          }`}
        >
          Historique ({history.length})
        </button>

        <button
          onClick={() => setSubTab('downloads')}
          className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
            subTab === 'downloads'
              ? 'bg-emerald-400 text-black shadow-md'
              : 'bg-[#121824] text-slate-300 hover:text-white'
          }`}
        >
          Hors-ligne (2)
        </button>
      </div>

      {/* 1. ONGLETS FAVORIS */}
      {subTab === 'favorites' && (
        <div>
          {favorites.length > 0 ? (
            <div className="grid grid-cols-3 gap-2.5">
              {favorites.map((item) => (
                <div key={item.id} className="relative group cursor-pointer">
                  <MediaPosterCard item={item} onClick={onSelectMedia} />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFavorite(item.id);
                    }}
                    className="absolute top-1 left-1 w-6 h-6 rounded-full bg-black/80 flex items-center justify-center text-rose-400 hover:text-rose-300 shadow"
                    title="Supprimer des favoris"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16 space-y-2">
              <Bookmark className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-xs font-bold text-slate-300">Aucun titre dans vos favoris</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Appuyez sur l'icône marque-page sur n'importe quel film ou série pour le retrouver ici.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 2. ONGLETS HISTORIQUE */}
      {subTab === 'history' && (
        <div>
          {history.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Dernières lectures</span>
                <button
                  onClick={onClearHistory}
                  className="text-[11px] text-rose-400 font-bold hover:underline"
                >
                  Effacer l'historique
                </button>
              </div>

              <div className="space-y-2">
                {history.map(({ item, progressPercent }) => (
                  <div
                    key={item.id}
                    onClick={() => onSelectMedia(item)}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#10141f] border border-white/5 cursor-pointer hover:bg-[#182030] transition-colors"
                  >
                    <div className="relative w-16 aspect-video rounded-lg overflow-hidden flex-shrink-0 bg-slate-800">
                      <img src={item.backdrop || item.poster} alt={item.title} className="w-full h-full object-cover" />
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                        <div className="h-full bg-emerald-400" style={{ width: `${progressPercent}%` }} />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-white truncate">{item.title}</h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">Avancement : {progressPercent}%</p>
                    </div>

                    <div className="w-7 h-7 rounded-full bg-emerald-400/20 text-emerald-300 flex items-center justify-center flex-shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-16 space-y-2">
              <Clock className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-xs font-bold text-slate-300">Historique vide</p>
              <p className="text-[11px] text-slate-500">Vos vidéos visionnées apparaîtront ici.</p>
            </div>
          )}
        </div>
      )}

      {/* 3. ONGLETS TÉLÉCHARGEMENTS HORS-LIGNE */}
      {subTab === 'downloads' && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>Mode Hors-ligne • Fichiers enregistrés dans Téléchargements / Koda</span>
          </div>

          {downloads.length === 0 ? (
            <div className="py-12 text-center bg-[#0d111a] rounded-2xl border border-white/5 px-4">
              <DownloadCloud className="w-10 h-10 text-slate-600 mx-auto mb-2.5" />
              <p className="text-sm font-bold text-slate-300">Aucun téléchargement hors-ligne</p>
              <p className="text-xs text-slate-500 mt-1">
                Ouvrez un film ou un épisode de série et appuyez sur « Télécharger » pour le regarder sans connexion.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {downloads.map((dl) => (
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
                      Fichier local • {formatFileSize(dl.sizeBytes)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => handleDeleteOffline(dl, e)}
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
      )}
    </div>
  );
};
