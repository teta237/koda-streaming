import React, { useState } from 'react';
import { MediaItem } from '../types';
import { Bookmark, Play, Trash2, Clock, DownloadCloud, Film, CheckCircle2 } from 'lucide-react';
import { MediaPosterCard } from '../components/MediaPosterCard';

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

  return (
    <div className="w-full min-h-screen px-3.5 pt-3 pb-28 max-w-md mx-auto select-none bg-black text-white">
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
            <span>Mode Hors-ligne disponible • Visionnez sans connexion Internet</span>
          </div>

          <div className="space-y-2">
            <div
              onClick={() => onSelectMedia(favorites[0] || ({ id: 'blade-runner-2099', title: 'Blade Runner 2099' } as any))}
              className="flex items-center gap-3 p-2.5 rounded-xl bg-[#10141f] border border-white/5 cursor-pointer hover:bg-[#182030] transition-colors"
            >
              <div className="relative w-16 aspect-video rounded-lg overflow-hidden flex-shrink-0 bg-slate-800">
                <img
                  src="https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=500&auto=format&fit=crop&q=80"
                  alt="Blade Runner 2099"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-white truncate">Blade Runner 2099 (Épisode 1)</h4>
                <p className="text-[10px] text-slate-400 mt-0.5">Fichier local 1080p FHD • 840 Mo</p>
              </div>
              <div className="w-7 h-7 rounded-full bg-emerald-400 text-black flex items-center justify-center flex-shrink-0">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </div>
            </div>

            <div
              onClick={() => onSelectMedia(favorites[1] || ({ id: 'steps-movie-2026', title: 'Steps' } as any))}
              className="flex items-center gap-3 p-2.5 rounded-xl bg-[#10141f] border border-white/5 cursor-pointer hover:bg-[#182030] transition-colors"
            >
              <div className="relative w-16 aspect-video rounded-lg overflow-hidden flex-shrink-0 bg-slate-800">
                <img
                  src="https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80"
                  alt="Steps"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-white truncate">Steps (Film complet)</h4>
                <p className="text-[10px] text-slate-400 mt-0.5">Fichier local 4K Ultra HD • 1.4 Go</p>
              </div>
              <div className="w-7 h-7 rounded-full bg-emerald-400 text-black flex items-center justify-center flex-shrink-0">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
