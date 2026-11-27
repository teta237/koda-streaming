import React, { useState, useEffect } from 'react';
import { MediaItem, Episode, ServerSource } from '../types/streaming';
import { CustomPlayer } from './CustomPlayer';
import {
  ArrowLeft,
  Tv,
  Film,
  AlertTriangle,
  RefreshCw,
  Home,
  Sparkles,
  Maximize,
  Volume2
} from 'lucide-react';

interface StandaloneMobilePlayerProps {
  mediaId: string;
  catalog: MediaItem[];
  onExit?: () => void;
}

export const StandaloneMobilePlayer: React.FC<StandaloneMobilePlayerProps> = ({
  mediaId,
  catalog,
  onExit
}) => {
  const [media, setMedia] = useState<MediaItem | null>(() => {
    return catalog.find(m => m.id === mediaId) || null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(!media);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Parse episode or season from URL if provided (e.g. ?s=1&ep=2 or ?season=1&episode=2)
  const [initialEpisode, setInitialEpisode] = useState<Episode | undefined>(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const sNum = parseInt(urlParams.get('s') || urlParams.get('season') || '0', 10);
    const epNum = parseInt(urlParams.get('ep') || urlParams.get('episode') || '0', 10);

    if (media && media.seasons && media.seasons.length > 0) {
      if (sNum > 0 && epNum > 0) {
        const season = media.seasons.find(s => s.seasonNumber === sNum);
        const ep = season?.episodes?.find(e => e.episodeNumber === epNum);
        if (ep) return ep;
      }
      return media.seasons[0]?.episodes?.[0];
    }
    return undefined;
  });

  // If media is not in initial catalog, fetch directly from API
  useEffect(() => {
    if (media) return;

    let isMounted = true;
    setIsLoading(true);
    setFetchError(null);

    fetch(`/api/catalog/${encodeURIComponent(mediaId)}`)
      .then(res => {
        if (!res.ok) throw new Error('Vidéo introuvable');
        return res.json();
      })
      .then(data => {
        if (!isMounted) return;
        if (data.success && data.item) {
          setMedia(data.item);
          // Set initial episode if series
          const urlParams = new URLSearchParams(window.location.search);
          const sNum = parseInt(urlParams.get('s') || urlParams.get('season') || '0', 10);
          const epNum = parseInt(urlParams.get('ep') || urlParams.get('episode') || '0', 10);
          if (data.item.seasons && data.item.seasons.length > 0) {
            if (sNum > 0 && epNum > 0) {
              const season = data.item.seasons.find((s: any) => s.seasonNumber === sNum);
              const ep = season?.episodes?.find((e: any) => e.episodeNumber === epNum);
              if (ep) setInitialEpisode(ep);
              else setInitialEpisode(data.item.seasons[0]?.episodes?.[0]);
            } else {
              setInitialEpisode(data.item.seasons[0]?.episodes?.[0]);
            }
          }
        } else {
          throw new Error('Média non trouvé sur le serveur');
        }
      })
      .catch(err => {
        if (!isMounted) return;
        console.error('Erreur chargement média autonome:', err);
        setFetchError(err.message || 'Impossible de charger la vidéo');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [mediaId, media]);

  // Handle closing player and notifying mobile wrapper if in WebView
  const handleClose = () => {
    // Notify React Native WebView if present
    try {
      if ((window as any).ReactNativeWebView?.postMessage) {
        (window as any).ReactNativeWebView.postMessage(JSON.stringify({ type: 'CLOSE_PLAYER', mediaId }));
      }
    } catch (e) {}

    // Notify flutter webview bridge if present
    try {
      if ((window as any).flutter_inappwebview?.callHandler) {
        (window as any).flutter_inappwebview.callHandler('closePlayer', mediaId);
      }
    } catch (e) {}

    // Native browser or iframe message
    try {
      window.parent?.postMessage({ type: 'CLOSE_PLAYER', mediaId }, '*');
    } catch (e) {}

    if (onExit) {
      onExit();
    } else {
      // Fallback: navigate to home without query
      const url = new URL(window.location.href);
      url.searchParams.delete('play');
      url.searchParams.delete('player');
      url.searchParams.delete('id');
      url.searchParams.delete('mobile');
      if (url.pathname.startsWith('/player/') || url.pathname.startsWith('/mobile-player/')) {
        url.pathname = '/';
      }
      window.location.href = url.toString();
    }
  };

  // Next episode handler
  const handleNextEpisode = () => {
    if (!media || !media.seasons || media.seasons.length === 0) return;
    const currentEp = initialEpisode || media.seasons[0]?.episodes?.[0];
    if (!currentEp) return;

    for (let sIdx = 0; sIdx < media.seasons.length; sIdx++) {
      const season = media.seasons[sIdx];
      const epIdx = season.episodes.findIndex(
        ep => ep.id === currentEp.id || ep.episodeNumber === currentEp.episodeNumber
      );
      if (epIdx !== -1) {
        if (epIdx + 1 < season.episodes.length) {
          setInitialEpisode(season.episodes[epIdx + 1]);
          return;
        } else if (sIdx + 1 < media.seasons.length && media.seasons[sIdx + 1].episodes.length > 0) {
          setInitialEpisode(media.seasons[sIdx + 1].episodes[0]);
          return;
        }
      }
    }
  };

  // Loading Screen
  if (isLoading) {
    return (
      <div className="fixed inset-0 w-screen h-screen bg-black z-50 flex flex-col items-center justify-center p-6 text-white select-none">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="relative">
            <div className="w-16 h-16 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center animate-pulse">
              <Film className="w-8 h-8 text-red-500" />
            </div>
            <RefreshCw className="w-6 h-6 text-white animate-spin absolute -bottom-1 -right-1" />
          </div>
          <div>
            <h3 className="font-bebas text-2xl tracking-wide">CHARGEMENT DU LECTEUR VIDÉO...</h3>
            <p className="text-xs text-zinc-400 mt-1">Connexion aux serveurs HD optimisés pour smartphone</p>
          </div>
        </div>
      </div>
    );
  }

  // Error Screen
  if (fetchError || !media) {
    return (
      <div className="fixed inset-0 w-screen h-screen bg-black z-50 flex flex-col items-center justify-center p-6 text-white select-none">
        <div className="max-w-md w-full bg-[#12141d] border border-zinc-800 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-full bg-red-600/20 text-red-400 flex items-center justify-center mx-auto border border-red-500/30">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-bebas text-2xl text-white">VIDÉO NON DISPONIBLE</h3>
            <p className="text-xs text-zinc-400 mt-1">
              {fetchError || 'Impossible de trouver la vidéo demandée. Elle a peut-être été déplacée ou son identifiant est invalide.'}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bebas text-base tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Retour à l'accueil</span>
          </button>
        </div>
      </div>
    );
  }

  // Standalone Fullscreen Ultra-Responsive Mobile Player
  return (
    <div className="fixed inset-0 w-screen h-screen bg-black z-50 flex flex-col overflow-hidden select-none">
      {/* 100% viewport player */}
      <div className="relative w-full h-full flex-1 bg-black">
        <CustomPlayer
          media={media}
          initialEpisode={initialEpisode}
          onClose={handleClose}
          onNextEpisode={handleNextEpisode}
          isEmbedded={false}
        />
      </div>
    </div>
  );
};
