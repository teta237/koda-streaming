import React, { useState, useEffect, useRef } from 'react';
import Hls from 'hls.js';
import { MediaItem, Episode, AdConfig } from '../types';
import { getBaseApiUrl } from '../services/api';
import { setNativeOrientation } from '../services/otaUpdate';
import {
  ArrowLeft,
  Play,
  Pause,
  Maximize,
  Minimize,
  Star,
  Plus,
  Check,
  Share2,
  Download,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Info,
  ThumbsUp,
  Send,
  X,
  RotateCcw,
  RotateCw,
  Sparkles,
  ExternalLink,
  SkipForward
} from 'lucide-react';

interface MediaDetailScreenProps {
  media: MediaItem;
  isFavorite: boolean;
  onToggleFavorite: (media: MediaItem) => void;
  onPlay: (media: MediaItem, episode?: Episode) => void;
  onBack: () => void;
  onSelectRelated: (media: MediaItem) => void;
  catalog?: MediaItem[];
  relatedItems?: MediaItem[];
  isVip?: boolean;
  adConfig?: AdConfig;
}

interface CommentItem {
  id: string;
  author: string;
  avatar: string;
  rating: number;
  date: string;
  text: string;
  likes: number;
  isLiked?: boolean;
}

export const MediaDetailScreen: React.FC<MediaDetailScreenProps> = ({
  media,
  isFavorite,
  onToggleFavorite,
  onPlay,
  onBack,
  onSelectRelated,
  catalog = [],
  relatedItems = [],
  isVip = false,
  adConfig,
}) => {
  // Video Player Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  // Playback State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Server & Stream Resolution
  const candidateUrlsRef = useRef<string[]>([]);
  const currentCandidateIdxRef = useRef<number>(0);
  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(false);
  const [selectedLanguage, setSelectedLanguage] = useState<'VF' | 'VOSTFR'>('VF');
  const [showLanguageMenu, setShowLanguageMenu] = useState<boolean>(false);
  const [selectedEpisode, setSelectedEpisode] = useState<Episode | undefined>(
    media.seasons?.[0]?.episodes?.[0]
  );

  // Reset player paused on poster thumbnail when switching to a similar video
  useEffect(() => {
    setHasStarted(false);
    setIsPlaying(false);
    setShowControls(true);
    setIsAdActive(false);
    setStreamError(null);
    setResolvedStreamUrl(null);
    setSelectedEpisode(media.seasons?.[0]?.episodes?.[0]);
  }, [media.id]);

  // UI Tabs & Modals
  const [activeTab, setActiveTab] = useState<'pour-vous' | 'commentaires'>('pour-vous');
  const [showInfoModal, setShowInfoModal] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // YouTube-Style Ad States (Pre-Roll, Mid-Roll, Pause Banner)
  const [isAdActive, setIsAdActive] = useState<boolean>(false);
  const [currentAdType, setCurrentAdType] = useState<'preroll' | 'midroll'>('preroll');
  const [adCountdown, setAdCountdown] = useState<number>(5);
  const [canSkipAd, setCanSkipAd] = useState<boolean>(false);
  const [showPauseBanner, setShowPauseBanner] = useState<boolean>(false);
  const [showUpcomingAdWarning, setShowUpcomingAdWarning] = useState<boolean>(false);
  const [consumedMidRolls, setConsumedMidRolls] = useState<Set<number>>(new Set());

  // Interactive Comments State
  const [comments, setComments] = useState<CommentItem[]>([
    {
      id: 'c-1',
      author: 'Alexandre_D',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
      rating: 5,
      date: 'Il y a 2 heures',
      text: 'Un chef-d\'œuvre absolu ! La qualité 4K sur le lecteur Koda est bluffante, zéro temps de chargement.',
      likes: 42
    },
    {
      id: 'c-2',
      author: 'Sarah_K',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
      rating: 5,
      date: 'Il y a 5 heures',
      text: 'La version française est excellente, les voix collent parfaitement aux acteurs.',
      likes: 19
    },
    {
      id: 'c-3',
      author: 'Lucas_Ciné',
      avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
      rating: 4,
      date: 'Hier',
      text: 'Très bon film d\'action. Le lecteur fluide sans pubs en VIP vaut vraiment le coup.',
      likes: 11
    }
  ]);
  const [newCommentText, setNewCommentText] = useState<string>('');
  const [newCommentRating, setNewCommentRating] = useState<number>(5);

  const rawEpisodes = media.seasons?.[0]?.episodes || [];
  const isDramaShort = media.category === 'drama-short' || media.isShortDrama || media.type === ('short-drama' as any);
  const isSeries = media.type === 'series' || isDramaShort || rawEpisodes.length > 0;
  const hasEpisodes = isSeries;
  const totalEpCount = Math.max(rawEpisodes.length, media.episodesCount || (isDramaShort ? 75 : 12));
  const displayEpisodes: Episode[] = rawEpisodes.length > 0
    ? rawEpisodes
    : Array.from({ length: totalEpCount }, (_, i) => ({
        id: `ep-${media.id}-${i + 1}`,
        episodeNumber: i + 1,
        title: `Épisode ${i + 1}`,
        duration: '1:35',
        thumbnail: media.poster,
        synopsis: `Épisode ${i + 1} de ${media.title}.`,
        isFree: true,
        directVideoUrl: media.directVideoUrl,
        servers: media.servers || []
      }));
  const episodes = displayEpisodes;
  const pool = catalog.length > 0 ? catalog : relatedItems;

  // Détection stricte Série vs Film et exclusion absolue des Shorts Dramas
  const isShortDrama = (m: MediaItem): boolean => {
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
      Boolean(m.isShortDrama) ||
      g.some((x) => ['short drama', 'drama short', 'shorts', 'short', 'netshort', 'vertical'].includes(x))
    );
  };

  const isCurrentSeries =
    media.type === 'series' ||
    media.category === 'series' ||
    (Array.isArray(media.seasons) && media.seasons.length > 0 && media.seasons.some(s => Array.isArray(s.episodes) && s.episodes.length > 0));

  const mediaGenres = (media.genres || []).map((g) => g.toLowerCase());

  // Proposer uniquement des séries similaires pour une série, ou des films similaires pour un film
  const similarItems = pool
    .filter((item) => {
      if (item.id === media.id) return false;
      if (isShortDrama(item)) return false;

      const itemIsSeries =
        item.type === 'series' ||
        item.category === 'series' ||
        (Array.isArray(item.seasons) && item.seasons.length > 0 && item.seasons.some(s => Array.isArray(s.episodes) && s.episodes.length > 0));

      return isCurrentSeries ? itemIsSeries : !itemIsSeries;
    })
    .sort((a, b) => {
      const aMatches = (a.genres || []).filter((g) => mediaGenres.includes(g.toLowerCase())).length;
      const bMatches = (b.genres || []).filter((g) => mediaGenres.includes(g.toLowerCase())).length;
      return bMatches - aMatches;
    })
    .slice(0, 10);

  // Auto-hide controls timer
  const resetControlsTimeout = () => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
      setShowLanguageMenu(false);
    }, 3500);
  };

  // Toast notification helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Timer automatique pour les publicités Pré-Roll et Mid-Roll (décompte actif)
  useEffect(() => {
    if (!isAdActive) return;
    const timer = setInterval(() => {
      setAdCountdown((prev) => {
        if (prev <= 1) {
          setCanSkipAd(true);
          setIsAdActive(false);
          if (videoRef.current) videoRef.current.play().catch(() => {});
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isAdActive]);

  // 1. Stream URL Resolution (Résolution automatique des flux distants et fallback garanti)
  useEffect(() => {
    let isCancelled = false;
    setIsResolvingStream(true);

    const targetServer = (selectedEpisode?.servers || media.servers || []).find(
      (s) => s.language === selectedLanguage
    ) || (selectedEpisode?.servers || media.servers || [])[0];

    let targetUrl =
      selectedEpisode?.directVideoUrl ||
      targetServer?.directUrl ||
      targetServer?.embedUrl ||
      media.directVideoUrl ||
      '';

    // Extraction automatique de l'ID DramaWave / DramaPops / ReelShort / FlexTV si présent
    if (!targetUrl || !targetUrl.startsWith('http') || targetUrl.includes('/sample.mp4')) {
      const epNum = selectedEpisode?.episodeNumber || 1;
      const dramafrenPlatforms = ['dramawave', 'dramapops', 'reelshort', 'shortmax', 'goodshort', 'moboreels', 'dramabite', 'kalostv', 'shotshort', 'microdrama', 'tvseries', 'idrama', 'flickreels'];
      const matchedPrefix = dramafrenPlatforms.find((p) => media.id?.startsWith(`${p}-`));
      const detectedPlatform =
        matchedPrefix ||
        ((media as any).source && dramafrenPlatforms.includes((media as any).source) ? (media as any).source : null) ||
        ((media as any).sourceMetadata?.source && dramafrenPlatforms.includes((media as any).sourceMetadata.source) ? (media as any).sourceMetadata.source : null);

      const dwId = detectedPlatform
        ? ((media as any).sourceMetadata?.originalId ||
           (media as any).sourceMetadata?.flextvDramaId ||
           (matchedPrefix && media.id ? media.id.slice(matchedPrefix.length + 1) : ''))
        : '';

      if (dwId && detectedPlatform) {
        const lang = detectedPlatform === 'dramapops' ? 'fr' : 'fr-FR';
        targetUrl = `https://${detectedPlatform}.dramafren.org/index.php?page=watch&id=${dwId}&ep=${epNum}&lang=${lang}`;
      } else {
        let flexId = (media as any).sourceMetadata?.flextvDramaId;
        if (!flexId && media.id && media.id.includes('flextv-')) {
          flexId = media.id.replace('flextv-', '');
        }
        if (!flexId && selectedEpisode?.id && selectedEpisode.id.includes('flextv-')) {
          const m = selectedEpisode.id.match(/flextv-(\d+)/);
          if (m) flexId = m[1];
        }
        if (flexId) {
          targetUrl = `https://flextv.dramafren.org/index.php?page=watch&id=${flexId}&no=${epNum}`;
        }
      }
    }

    const base = getBaseApiUrl();

    // Collect ALL available servers for this media/episode to try in priority order
    const allServers = selectedEpisode?.servers || media.servers || [];
    const serversForLang = allServers.filter((s) => s.language === selectedLanguage);
    const orderedServers = serversForLang.length > 0 ? serversForLang : allServers;

    // Build list of candidate URLs: direct first, then all server embedUrls
    const candidateUrls: string[] = [];
    if (targetUrl && targetUrl.startsWith('http')) candidateUrls.push(targetUrl);
    for (const srv of orderedServers) {
      const u = srv.directUrl || srv.embedUrl;
      if (u && u.startsWith('http') && !candidateUrls.includes(u)) {
        candidateUrls.push(u);
      }
    }
    candidateUrlsRef.current = candidateUrls;
    currentCandidateIdxRef.current = 0;

    // Try each candidate URL through the proxy resolver until one works
    async function tryResolveStream() {
      for (let i = 0; i < candidateUrls.length; i++) {
        const url = candidateUrls[i];
        if (isCancelled) return;
        try {
          // Always resolve through the backend proxy (handles CORS, expiration, referer)
          const resp = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(url)}`);
          const data = await resp.json();
          if (isCancelled) return;
          if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4') && !data.streamUrl.includes('BigBuckBunny')) {
            // Use proxy URL to avoid CORS — backend rewrites HLS playlists with proxy paths
            const streamToPlay = data.proxyUrl ? `${base}${data.proxyUrl}` : data.streamUrl;
            currentCandidateIdxRef.current = i;
            setIsResolvingStream(false);
            setResolvedStreamUrl(streamToPlay);
            return;
          }
        } catch {
          // This server failed, try next
        }
      }
      // All servers exhausted — never play /ref_video.mp4
      if (!isCancelled) {
        setIsResolvingStream(false);
        setResolvedStreamUrl(null);
        setStreamError('Flux vidéo source indisponible pour ce serveur.');
      }
    }

    setStreamError(null);
    if (candidateUrls.length > 0) {
      tryResolveStream();
    } else {
      setIsResolvingStream(false);
      setResolvedStreamUrl(null);
      setStreamError('Aucune source vidéo disponible pour ce média.');
    }

    return () => {
      isCancelled = true;
    };
  }, [media.id, selectedEpisode?.id, selectedLanguage]);

  // Silent automatic failover to next backup server on playback/HLS error
  const switchToNextBackupServer = async (): Promise<boolean> => {
    const urls = candidateUrlsRef.current;
    const base = getBaseApiUrl();
    for (let nextIdx = currentCandidateIdxRef.current + 1; nextIdx < urls.length; nextIdx++) {
      currentCandidateIdxRef.current = nextIdx;
      const url = urls[nextIdx];
      try {
        const resp = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(url)}`);
        const data = await resp.json();
        if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4') && !data.streamUrl.includes('BigBuckBunny')) {
          const streamToPlay = data.proxyUrl ? `${base}${data.proxyUrl}` : data.streamUrl;
          setStreamError(null);
          setIsBuffering(true);
          setResolvedStreamUrl(streamToPlay);
          return true;
        }
      } catch {
        // Silently try next backup server
      }
    }
    return false;
  };

  // 2. Video Player & HLS Stream Attachment
  useEffect(() => {
    if (!videoRef.current || !resolvedStreamUrl) return;

    const video = videoRef.current;

    if (resolvedStreamUrl.includes('.m3u8') || resolvedStreamUrl.includes('proxy-stream')) {
      if (Hls.isSupported()) {
        if (hlsRef.current) hlsRef.current.destroy();
        let hlsRetryCount = 0;
        const MAX_HLS_RETRIES = 3;
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          fragLoadingMaxRetry: 3,
          manifestLoadingMaxRetry: 3,
          levelLoadingMaxRetry: 3,
        });
        hls.loadSource(resolvedStreamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setIsBuffering(false);
          hlsRetryCount = 0;
          if (hasStarted && !isAdActive) {
            video.play().catch(() => {});
            setIsPlaying(true);
          }
        });
        hls.on(Hls.Events.ERROR, (_, errData) => {
          if (errData.fatal) {
            console.warn('[HLS Fatal Error]', errData.type, errData.details, `retry ${hlsRetryCount}/${MAX_HLS_RETRIES}`);
            hlsRetryCount++;
            if (hlsRetryCount > MAX_HLS_RETRIES) {
              hls.destroy();
              switchToNextBackupServer().then((switched) => {
                if (!switched) {
                  setResolvedStreamUrl(null);
                  setStreamError('Erreur de lecture du flux vidéo source.');
                }
              });
              return;
            }
            if (errData.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
            } else if (errData.type === Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              hls.destroy();
              switchToNextBackupServer().then((switched) => {
                if (!switched) {
                  setResolvedStreamUrl(null);
                  setStreamError('Erreur de lecture du flux vidéo source.');
                }
              });
            }
          }
        });
        hlsRef.current = hls;
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = resolvedStreamUrl;
        if (hasStarted && !isAdActive) {
          video.play().catch(() => {});
          setIsPlaying(true);
        }
      }
    } else {
      video.src = resolvedStreamUrl;
      if (hasStarted && !isAdActive) {
        video.play().catch(() => {});
        setIsPlaying(true);
      }
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [resolvedStreamUrl, hasStarted, isAdActive]);

  // 3. Play / Pause Toggle
  const togglePlayPause = () => {
    if (!hasStarted) {
      setHasStarted(true);
      if (!isVip && adConfig?.enabled && adConfig.preRoll?.enabled) {
        setIsAdActive(true);
        setCurrentAdType('preroll');
        setAdCountdown(adConfig.preRoll.skipDelaySeconds || 5);
        setCanSkipAd(false);
      } else {
        setIsBuffering(false);
        if (videoRef.current) {
          videoRef.current.play().catch(() => {});
          setIsPlaying(true);
        }
      }
      return;
    }

    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
      if (!isVip && adConfig?.enabled && adConfig.pauseBanner?.enabled) {
        setShowPauseBanner(true);
      }
    } else {
      setShowPauseBanner(false);
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  // 4. Fullscreen & Orientation Lock (Format paysage automatique uniquement pour Films & Séries)
  const toggleFullscreen = async () => {
    if (!playerContainerRef.current) return;

    try {
      if (!isFullscreen && !document.fullscreenElement) {
        if (playerContainerRef.current.requestFullscreen) {
          await playerContainerRef.current.requestFullscreen().catch(() => {});
        } else if ((playerContainerRef.current as any).webkitRequestFullscreen) {
          await (playerContainerRef.current as any).webkitRequestFullscreen().catch(() => {});
        }
        await setNativeOrientation('landscape');
        setIsFullscreen(true);
      } else {
        if (document.fullscreenElement) {
          if (document.exitFullscreen) {
            await document.exitFullscreen().catch(() => {});
          } else if ((document as any).webkitExitFullscreen) {
            await (document as any).webkitExitFullscreen().catch(() => {});
          }
        }
        await setNativeOrientation('portrait');
        setIsFullscreen(false);
      }
    } catch (e) {
      console.warn('Fullscreen error:', e);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      const isFs = !!document.fullscreenElement;
      if (!isFs) {
        setIsFullscreen(false);
        setNativeOrientation('portrait');
      } else {
        setIsFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      setNativeOrientation('portrait');
    };
  }, []);

  // 5. Time Updates & YouTube Mid-Roll triggers
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 0;
    setCurrentTime(cur);
    setDuration(dur);

    if (isVip || !adConfig?.enabled) return;

    // Mid-roll checkpoints at 25%, 50%, 75%
    if (dur > 60) {
      const points = [Math.floor(dur * 0.25), Math.floor(dur * 0.50), Math.floor(dur * 0.75)];
      for (const p of points) {
        if (cur >= p - 5 && cur < p && !consumedMidRolls.has(p)) {
          setShowUpcomingAdWarning(true);
        } else if (cur >= p && !consumedMidRolls.has(p)) {
          setShowUpcomingAdWarning(false);
          setConsumedMidRolls((prev) => new Set(prev).add(p));
          videoRef.current.pause();
          setIsPlaying(false);
          setCurrentAdType('midroll');
          setAdCountdown(adConfig.midRoll?.skipDelaySeconds || 5);
          setCanSkipAd(false);
          setIsAdActive(true);
          break;
        }
      }
    }
  };

  // Seek Progress
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
  };

  const handleSkipSeconds = (delta: number) => {
    if (!videoRef.current) return;
    const target = Math.max(0, Math.min(duration, videoRef.current.currentTime + delta));
    videoRef.current.currentTime = target;
    setCurrentTime(target);
    resetControlsTimeout();
  };

  // Format MM:SS
  const formatTime = (sec: number) => {
    if (isNaN(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Post Comment Handler
  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    const newComment: CommentItem = {
      id: `c-${Date.now()}`,
      author: 'Vous',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
      rating: newCommentRating,
      date: 'À l\'instant',
      text: newCommentText.trim(),
      likes: 0
    };

    setComments([newComment, ...comments]);
    setNewCommentText('');
    showToast('Votre commentaire a été publié avec succès !');
  };

  const handleToggleLike = (commentId: string) => {
    setComments(comments.map(c => {
      if (c.id === commentId) {
        const isLiked = !c.isLiked;
        return {
          ...c,
          isLiked,
          likes: isLiked ? c.likes + 1 : c.likes - 1
        };
      }
      return c;
    }));
  };

  // Share Handler
  const handleShare = async () => {
    const shareData = {
      title: media.title,
      text: `Regarde ${media.title} en 4K sur Koda !`,
      url: window.location.href,
    };
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
      } catch {}
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast('Lien du film copié dans le presse-papier !');
      } catch {
        showToast('Partage disponible');
      }
    }
  };

  // Download Handler
  const handleDownload = () => {
    showToast('Téléchargement haute définition 4K démarré...');
  };

  return (
    <div className="min-h-screen bg-black text-white pb-24 select-none animate-fadeIn border-none">
      {/* 🎬 1. RECTANGULAR INLINE VIDEO PLAYER (FORMAT RECTANGULAIRE CONFORME À LA CAPTURE) */}
      <div
        ref={playerContainerRef}
        onMouseMove={resetControlsTimeout}
        onClick={resetControlsTimeout}
        className={`relative w-full bg-black overflow-hidden select-none transition-all ${
          isFullscreen
            ? 'fixed inset-0 z-50 flex items-center justify-center'
            : 'aspect-[16/9] sm:aspect-[16/10] max-h-[360px] border-none'
        }`}
      >
        {/* VIDEO ELEMENT (100% NOTRE PROPRE LECTEUR NATIF, ZÉRO LECTEUR DISTANT) */}
        <video
          ref={videoRef}
          playsInline
          className="w-full h-full object-contain cursor-pointer"
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onLoadedData={() => setIsBuffering(false)}
          onPlaying={() => {
            setIsBuffering(false);
            setIsPlaying(true);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setHasStarted(false);
          }}
          onError={() => {
            console.warn('[Player] Stream error on source, trying backup:', resolvedStreamUrl);
            switchToNextBackupServer().then((switched) => {
              if (!switched) {
                setIsBuffering(false);
                setIsPlaying(false);
                setStreamError('Le flux source n’a pas pu être chargé.');
              }
            });
          }}
          onClick={togglePlayPause}
        />

        {/* ERREUR FLUX SOURCE (JAMAIS DE VIDÉO PAR DÉFAUT) */}
        {streamError && hasStarted && !isAdActive && (
          <div className="absolute inset-0 z-20 bg-black/90 flex flex-col items-center justify-center p-4 text-center gap-2">
            <p className="text-xs font-bold text-rose-400">{streamError}</p>
            <p className="text-[11px] text-slate-400">Changez de serveur ou de langue (VF / VOSTFR).</p>
          </div>
        )}

        {/* POSTER INITIAL AVEC VIGNETTES SI LA LECTURE N'A PAS ENCORE COMMENCÉ */}
        {!hasStarted && (
          <div className="absolute inset-0 z-10 bg-slate-950">
            <img
              src={media.backdrop || media.poster}
              alt={media.title}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/60 pointer-events-none" />
          </div>
        )}

        {/* EN-TÊTE DU LECTEUR : BOUTON RETOUR + TITRE EN MAJUSCULES + BADGE HD/4K */}
        <div
          className={`absolute top-2 inset-x-3 flex items-center justify-between z-30 transition-opacity duration-300 ${
            showControls || !hasStarted ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Bouton Retour avec pastille et titre */}
          <button
            onClick={isFullscreen ? toggleFullscreen : onBack}
            className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white font-black text-xs uppercase tracking-wider border border-white/10 active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="truncate max-w-[180px] sm:max-w-[260px] drop-shadow">
              {media.title}
            </span>
          </button>

          {/* Badge HD / 4K vert comme sur la capture */}
          <div className="px-2 py-0.5 rounded bg-black/70 border border-emerald-500/80 text-emerald-400 font-black text-[11px] shadow-md shadow-emerald-500/20">
            {media.quality?.includes('4K') ? '4K' : 'HD'}
          </div>
        </div>

        {/* BOUTON PLAY CENTRAL (GRAND BOUTON CIRCULAIRE CYAN/ÉMERAUDE CONFORME À LA CAPTURE) */}
        {(!hasStarted || (!isPlaying && !showPauseBanner)) && !isAdActive && (
          <div className="absolute inset-0 flex items-center justify-center z-25 pointer-events-none">
            {isResolvingStream && hasStarted ? (
              // Show spinner when resolving stream after user clicked play
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 rounded-full border-4 border-cyan-500/20 border-t-cyan-400 animate-spin" />
                <span className="text-xs text-cyan-300 font-semibold animate-pulse">Chargement du flux...</span>
              </div>
            ) : (
              <button
                onClick={togglePlayPause}
                className="pointer-events-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#00d2ff] via-[#00f2fe] to-[#10b981] hover:brightness-110 text-black flex items-center justify-center shadow-[0_0_25px_rgba(0,210,255,0.6)] active:scale-90 transition-transform cursor-pointer border-none"
                title="Lancer la lecture"
              >
                <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current ml-1" />
              </button>
            )}
          </div>
        )}

        {/* BUFFERING SPINNER */}
        {isBuffering && hasStarted && !isAdActive && (
          <div className="absolute inset-0 flex items-center justify-center z-25 pointer-events-none">
            <div className="w-12 h-12 rounded-full border-4 border-cyan-500/20 border-t-cyan-400 animate-spin" />
          </div>
        )}

        {/* BANDE INFÉRIEURE DU LECTEUR : TIMER + TIMELINE + BOUTON PLEIN ÉCRAN AGRANDIR */}
        <div
          className={`absolute bottom-0 inset-x-0 p-2.5 sm:p-3 bg-gradient-to-t from-black via-black/80 to-transparent z-30 flex items-center gap-2.5 transition-opacity duration-300 ${
            showControls || !hasStarted ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Timer: 00:00 / 00:01 */}
          <span className="text-[11px] font-mono font-bold text-slate-200 tracking-tight shrink-0 drop-shadow">
            {formatTime(currentTime)} / {formatTime(duration || 60)}
          </span>

          {/* Progress Timeline */}
          <div className="relative flex-1 flex items-center">
            <input
              type="range"
              min={0}
              max={duration || 60}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1 bg-white/25 rounded-lg appearance-none cursor-pointer accent-[#00d2ff]"
            />
          </div>

          {/* Bouton Agrandir / Plein Écran (Bascule en format paysage TV) */}
          <button
            onClick={toggleFullscreen}
            className="p-1 rounded text-white/90 hover:text-white active:scale-90 transition-transform shrink-0"
            title={isFullscreen ? 'Réduire' : 'Agrandir en plein écran paysage'}
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4 drop-shadow" />
            ) : (
              <Maximize className="w-4 h-4 drop-shadow" />
            )}
          </button>
        </div>

        {/* YOUTUBE-STYLE PRE-ROLL & MID-ROLL ADS */}
        {isAdActive && !isVip && (
          <div className="absolute inset-0 z-45 bg-black/95 flex flex-col items-center justify-center p-4">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400 text-black font-black text-xs mb-3">
              <span>Publicité {currentAdType === 'preroll' ? 'Pré-Roll' : 'Mid-Roll'}</span>
            </div>
            <p className="text-xs text-slate-300 text-center max-w-xs mb-4">
              Passez à l'abonnement VIP pour regarder 100% sans interruption publicitaire.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setIsAdActive(false);
                  if (videoRef.current) videoRef.current.play().catch(() => {});
                }}
                className="px-4 py-1.5 rounded-full bg-white text-black font-black text-xs shadow-lg active:scale-95 transition-transform cursor-pointer"
              >
                {canSkipAd || adCountdown <= 0 ? "Passer l'annonce ▶" : `Passer l'annonce (${adCountdown}s)`}
              </button>
            </div>
          </div>
        )}

        {/* BANNIÈRE PAUSE SPONSORISÉE */}
        {showPauseBanner && !isVip && (
          <div className="absolute inset-0 z-35 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-xs p-3.5 rounded-2xl bg-[#121824] border border-amber-400/30 text-center space-y-2 shadow-2xl">
              <h4 className="text-xs font-black text-white">Koda Pass VIP</h4>
              <p className="text-[10px] text-slate-300">
                Films et séries en 4K Ultra HD illimité et 100% sans aucune publicité.
              </p>
              <button
                onClick={togglePlayPause}
                className="w-full py-1.5 rounded-full bg-gradient-to-r from-[#dfab52] to-[#f7d692] text-black font-black text-xs active:scale-95 shadow-md"
              >
                Reprendre la lecture ▶
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. DÉTAILS SOUS LE LECTEUR : TITRE + INFO > + MÉTADONNÉES EN LIGNE */}
      <div className="px-3.5 pt-3 space-y-2.5 max-w-md mx-auto">
        {/* Titre & Bouton Info > */}
        <div className="flex items-center justify-between">
          <h1 className="text-lg sm:text-xl font-black text-white tracking-tight truncate">
            {media.title}
          </h1>

          <button
            onClick={() => setShowInfoModal(true)}
            className="flex items-center gap-0.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <span>Info</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </button>
        </div>

        {/* Ligne métadonnées : ▶ ⭐ 8,5 | 2026 | Action | 1h35 */}
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Play className="w-3 h-3 text-slate-400 fill-current" />
          <div className="flex items-center gap-1 text-amber-400 font-bold">
            <Star className="w-3 h-3 fill-current" />
            <span>{media.rating ? media.rating.toString().replace('.', ',') : '8,5'}</span>
          </div>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300">{media.year || 2026}</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300">{media.genres?.[0] || 'Action'}</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300">{media.duration || '1h35'}</span>
        </div>

        {/* 3. LIGNE DES BOUTONS D'ACTION (TOUS LES ÉLÉMENTS SUR LA MÊME LIGNE COMME DEMANDÉ) */}
        <div className="flex items-center justify-between gap-1.5 pt-1">
          {/* Bouton Favoris (simplifié comme suggéré par l'utilisateur) */}
          <button
            onClick={() => onToggleFavorite(media)}
            className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[11px] font-bold transition-all shrink-0 active:scale-95 border ${
              isFavorite
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40 shadow-sm'
                : 'bg-[#141a26] text-slate-200 border-white/10 hover:border-white/20'
            }`}
            title={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          >
            {isFavorite ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Plus className="w-3.5 h-3.5" />}
            <span className="truncate">{isFavorite ? 'Favori' : 'Favoris'}</span>
          </button>

          {/* Bouton Partager */}
          <button
            onClick={handleShare}
            className="flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-[#141a26] text-slate-200 text-[11px] font-bold hover:border-white/20 active:scale-95 transition-all shrink-0 border border-white/10"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="truncate">Partager</span>
          </button>

          {/* Bouton Télécharger */}
          <button
            onClick={handleDownload}
            className="flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-[#141a26] text-slate-200 text-[11px] font-bold hover:border-white/20 active:scale-95 transition-all shrink-0 border border-white/10"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="truncate">Télécharger</span>
          </button>

          {/* Bouton Icône Message / Commentaires */}
          <button
            onClick={() => setActiveTab('commentaires')}
            className={`p-2 rounded-xl transition-all shrink-0 border active:scale-95 ${
              activeTab === 'commentaires'
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40'
                : 'bg-[#141a26] text-slate-200 border-white/10 hover:border-white/20'
            }`}
            title="Commentaires"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>

          {/* Sélecteur de Version Audio (sur la même ligne) */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowLanguageMenu(!showLanguageMenu)}
              className="flex items-center gap-1 py-2 px-2 rounded-xl bg-[#141a26] text-slate-200 text-[11px] font-bold border border-white/10 active:scale-95 transition-all"
            >
              <span>{selectedLanguage === 'VF' ? 'VF' : 'VOST'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showLanguageMenu && (
              <div className="absolute right-0 top-10 z-30 w-44 rounded-xl bg-[#121824] border border-white/15 p-1 shadow-2xl space-y-1 animate-fadeIn">
                <button
                  onClick={() => {
                    setSelectedLanguage('VF');
                    setShowLanguageMenu(false);
                    showToast('Version audio : VF (Français)');
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    selectedLanguage === 'VF' ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  VF (Français)
                </button>
                <button
                  onClick={() => {
                    setSelectedLanguage('VOSTFR');
                    setShowLanguageMenu(false);
                    showToast('Version audio : VOSTFR (Sous-titré)');
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    selectedLanguage === 'VOSTFR' ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  VOSTFR (Sous-titré)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* SECTION ÉPISODES (SI SÉRIE OU DRAMA SHORT) */}
        {hasEpisodes && (
          <div className="pt-2 pb-1 space-y-2 border-t border-white/10 mt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-white uppercase tracking-wider">
                  Épisodes
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-slate-300">
                  {displayEpisodes.length} Éps
                </span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-400">
                Épisode {selectedEpisode?.episodeNumber || 1} sélectionné
              </span>
            </div>

            {/* Rangée horizontale scrollable d'épisodes */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {displayEpisodes.slice(0, 40).map((ep) => {
                const isSelected = (selectedEpisode?.episodeNumber || 1) === ep.episodeNumber;
                return (
                  <button
                    key={ep.id}
                    onClick={() => {
                      setSelectedEpisode(ep);
                      setHasStarted(true);
                      if (videoRef.current) {
                        videoRef.current.currentTime = 0;
                        videoRef.current.play().catch(() => {});
                      }
                      showToast(`Lecture de l'Épisode ${ep.episodeNumber}`);
                    }}
                    className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border active:scale-95 ${
                      isSelected
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-400/60 shadow-md shadow-emerald-500/20'
                        : 'bg-[#121824] text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <Play className={`w-3 h-3 ${isSelected ? 'fill-current' : 'text-slate-500'}`} />
                    <span>Ép. {ep.episodeNumber}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. ONGLETS : "Pour vous" & "Commentaires (54)" AVEC POINT ROUGE */}
        <div className="flex items-center gap-6 border-b border-white/10 pt-4">
          <button
            onClick={() => setActiveTab('pour-vous')}
            className={`pb-2.5 text-sm font-extrabold transition-all relative ${
              activeTab === 'pour-vous' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Pour vous</span>
            {activeTab === 'pour-vous' && (
              <div className="absolute bottom-0 inset-x-0 h-0.5 bg-emerald-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('commentaires')}
            className={`pb-2.5 text-sm font-extrabold transition-all relative flex items-center gap-1.5 ${
              activeTab === 'commentaires' ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Commentaires ({comments.length + 51})</span>
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            {activeTab === 'commentaires' && (
              <div className="absolute bottom-0 inset-x-0 h-0.5 bg-emerald-400 rounded-full" />
            )}
          </button>
        </div>

        {/* 5. CONTENU DES ONGLETS */}
        <div className="pt-2">
          {/* ONGLET 1: "POUR VOUS" (GRILLE À 3 COLONNES AVEC BADGE VF • VOSTFR ET NOTE EN BAS À GAUCHE) */}
          {activeTab === 'pour-vous' && (
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {similarItems.map((item) => {
                const epCount = item.seasons?.[0]?.episodes?.length || (item.type === 'series' ? 4 : null);
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectRelated(item)}
                    className="flex flex-col cursor-pointer group select-none active:scale-95 transition-transform"
                  >
                    {/* Affiche avec badges */}
                    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#0d121c] shadow-lg border border-white/5">
                      <img
                        src={item.poster}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />

                      {/* Badge du haut : VF • VOSTFR avec bordure verte comme sur la capture */}
                      <div className="absolute top-1.5 inset-x-1.5 flex justify-center pointer-events-none">
                        <span className="px-1.5 py-0.5 rounded bg-black/75 border border-emerald-500/80 text-emerald-400 font-extrabold text-[8px] shadow-sm tracking-tight">
                          VF • VOSTFR
                        </span>
                      </div>

                      {/* Badge du bas à gauche : ⭐ Note & Épisodes */}
                      <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 pointer-events-none">
                        <div className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-black/80 text-white font-bold text-[8.5px] shadow">
                          <Star className="w-2 h-2 text-amber-400 fill-current" />
                          <span>{item.rating || '8,5'}</span>
                        </div>
                        {epCount && (
                          <span className="px-1 py-0.5 rounded bg-black/80 text-slate-300 font-semibold text-[8px] shadow">
                            {epCount} Éps
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Titre & Sous-titre sous l'affiche */}
                    <div className="mt-1.5 px-0.5">
                      <h4 className="text-[11px] font-bold text-white line-clamp-1 group-hover:text-emerald-400 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[9.5px] text-slate-400 line-clamp-1 mt-0.5">
                        {item.year || 2024} • {item.genres?.[0] || 'Film'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ONGLET 2: "COMMENTAIRES" (SYSTÈME RÉACTIF DE COMMENTAIRES) */}
          {activeTab === 'commentaires' && (
            <div className="space-y-4 pt-1">
              {/* Formulaire d'ajout de commentaire */}
              <form onSubmit={handleAddComment} className="p-3 rounded-2xl bg-[#121824] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Votre avis</span>
                  {/* Sélecteur d'étoiles */}
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setNewCommentRating(star)}
                        className="p-0.5"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= newCommentRating
                              ? 'text-amber-400 fill-current'
                              : 'text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Écrivez un commentaire..."
                    className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center justify-center shrink-0 active:scale-95 transition-all shadow-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>

              {/* Liste des avis */}
              <div className="space-y-2.5">
                {comments.map((c) => (
                  <div key={c.id} className="p-3 rounded-2xl bg-[#0f141f] border border-white/5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img src={c.avatar} alt={c.author} className="w-6 h-6 rounded-full object-cover" />
                        <div>
                          <h5 className="text-xs font-bold text-white">{c.author}</h5>
                          <span className="text-[9.5px] text-slate-500">{c.date}</span>
                        </div>
                      </div>

                      {/* Étoiles de l'avis */}
                      <div className="flex items-center text-amber-400">
                        {Array.from({ length: c.rating }).map((_, i) => (
                          <Star key={i} className="w-2.5 h-2.5 fill-current" />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {c.text}
                    </p>

                    {/* J'aime */}
                    <div className="flex items-center justify-end">
                      <button
                        onClick={() => handleToggleLike(c.id)}
                        className={`flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                          c.isLiked ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className={`w-3 h-3 ${c.isLiked ? 'fill-current' : ''}`} />
                        <span>{c.likes}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6. MODAL D'INFORMATIONS DÉTAILLÉES (OUVERT VIA LE BOUTON INFO >) */}
      {showInfoModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-[#121824] border border-white/15 p-4 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-sm font-black text-white">{media.title} — Informations</h3>
              <button
                onClick={() => setShowInfoModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Synopsis complet */}
            <div className="space-y-1">
              <span className="text-[11px] font-bold text-emerald-400">Synopsis</span>
              <p className="text-xs text-slate-300 leading-relaxed">
                {media.synopsis || 'Aucun résumé disponible pour ce contenu.'}
              </p>
            </div>

            {/* Distribution */}
            {media.cast && media.cast.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-emerald-400">Acteurs principaux</span>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {media.cast.map((act, i) => (
                    <div key={i} className="flex flex-col items-center w-14 shrink-0 text-center">
                      <img src={act.avatar} alt={act.name} className="w-10 h-10 rounded-full object-cover" />
                      <span className="text-[9.5px] font-bold text-white truncate w-full mt-1">{act.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => setShowInfoModal(false)}
              className="w-full py-2.5 rounded-full bg-emerald-500 text-black font-black text-xs active:scale-95 transition-all shadow-lg"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-20 inset-x-4 max-w-sm mx-auto z-50 py-2.5 px-4 rounded-full bg-[#121824]/95 text-white text-xs font-bold border border-emerald-400/50 shadow-2xl flex items-center justify-center text-center animate-bounce">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
