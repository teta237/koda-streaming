import React, { useState, useEffect, useRef } from 'react';
import Hls from 'hls.js';
import { MediaItem, Episode, AdConfig } from '../types';
import { getBaseApiUrl } from '../services/api';
import {
  ArrowLeft,
  Play,
  Pause,
  Heart,
  Star,
  MessageSquare,
  Share2,
  ListVideo,
  Lock,
  Unlock,
  Sparkles,
  ChevronUp,
  ChevronDown,
  SkipForward,
  SkipBack,
  X,
  Send,
  Volume2,
  VolumeX,
  Crown
} from 'lucide-react';
import { ShareDramaModal } from '../components/ShareDramaModal';

interface DramaShortsScreenProps {
  dramas: MediaItem[];
  initialDramaId?: string;
  initialEpisodeNumber?: number;
  onBack: () => void;
  isVip: boolean;
  onOpenVip: () => void;
  adConfig?: AdConfig;
}

export const DramaShortsScreen: React.FC<DramaShortsScreenProps> = ({
  dramas,
  initialDramaId,
  initialEpisodeNumber = 1,
  onBack,
  isVip,
  onOpenVip,
  adConfig,
}) => {
  // Current Drama Index
  const initialIndex = Math.max(
    0,
    dramas.findIndex((d) => d.id === initialDramaId)
  );
  const [currentDramaIndex, setCurrentDramaIndex] = useState<number>(initialIndex);
  const currentDrama = dramas[currentDramaIndex] || dramas[0];

  // Current Episode
  const rawEpisodes = currentDrama?.seasons?.[0]?.episodes || [];
  const flexId = currentDrama?.id?.startsWith('flextv-')
    ? currentDrama.id.replace('flextv-', '')
    : null;
  const dramafrenPlatforms = ['dramawave', 'dramapops', 'reelshort', 'shortmax', 'goodshort', 'moboreels', 'dramabite', 'kalostv', 'shotshort', 'microdrama', 'tvseries', 'idrama', 'flickreels'];
  const matchedPlatformPrefix = dramafrenPlatforms.find((p) => currentDrama?.id?.startsWith(`${p}-`));
  const sourcePlatform = matchedPlatformPrefix || ((currentDrama as any)?.source && dramafrenPlatforms.includes((currentDrama as any).source) ? (currentDrama as any).source : ((currentDrama as any)?.sourceMetadata?.source && dramafrenPlatforms.includes((currentDrama as any).sourceMetadata.source) ? (currentDrama as any).sourceMetadata.source : null));
  const dramawaveId = matchedPlatformPrefix && currentDrama?.id
    ? currentDrama.id.slice(matchedPlatformPrefix.length + 1)
    : (sourcePlatform
        ? ((currentDrama as any)?.sourceMetadata?.originalId || (currentDrama as any)?.sourceMetadata?.flextvDramaId)
        : null);

  // Calcul dynamique des épisodes réels (utilise la valeur réelle du drama importé/scrapé, sans forcer 60)
  const realEpisodesCount = rawEpisodes.length > 0
    ? rawEpisodes.length
    : (currentDrama?.episodesCount && currentDrama.episodesCount > 0
        ? currentDrama.episodesCount
        : 30);
  const totalEpCount = realEpisodesCount;
  const episodesList = Array.from({ length: totalEpCount }, (_, i) => {
    const epNum = i + 1;
    const existing = rawEpisodes[i];
    const flexWatchUrl = flexId
      ? `https://flextv.dramafren.org/index.php?page=watch&id=${flexId}&no=${epNum}`
      : undefined;
    const dwWatchUrl = dramawaveId && sourcePlatform
      ? `https://${sourcePlatform}.dramafren.org/index.php?page=watch&id=${dramawaveId}&ep=${epNum}&lang=${sourcePlatform === 'dramapops' ? 'fr' : 'fr-FR'}`
      : undefined;

    const rawUrl =
      existing?.directVideoUrl ||
      existing?.servers?.[0]?.embedUrl ||
      (existing?.servers?.[0] as any)?.url;
    const cleanRawUrl = rawUrl && !rawUrl.includes('/sample.mp4') ? rawUrl : undefined;

    // Priorité absolue au flux distinct et unique de cet épisode spécifique
    const perEpUrl = cleanRawUrl || dwWatchUrl || flexWatchUrl;

    return {
      id: existing?.id || `ep-${currentDrama?.id || 'd'}-${epNum}`,
      episodeNumber: epNum,
      title: existing?.title || `Épisode ${epNum}`,
      duration: existing?.duration || '1:30',
      thumbnail: existing?.thumbnail || currentDrama?.poster,
      directVideoUrl: perEpUrl,
      servers: existing?.servers || (perEpUrl ? [{ id: `srv-${epNum}`, name: dramawaveId ? 'DramaWave HD' : 'FlexTV HD', url: perEpUrl, embedUrl: perEpUrl }] : []),
      isFree: i < 5,
    };
  });

  const [currentEpNum, setCurrentEpNum] = useState<number>(initialEpisodeNumber);
  const currentEpisode = episodesList.find((e) => e.episodeNumber === currentEpNum) || episodesList[0];

  // Player state
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const candidateUrlsRef = useRef<string[]>([]);
  const currentCandidateIdxRef = useRef<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);

  // Auto-hide UI Controls after 3.5s of user inactivity (exact request)
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimeoutRef = useRef<any>(null);

  const resetControlsTimeout = () => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3500); // 3.5 secondes
  };

  useEffect(() => {
    if (isPlaying) {
      resetControlsTimeout();
    } else {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      setShowControls(true);
    }
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying, currentEpNum]);

  // Social & Interaction State
  const [isLiked, setIsLiked] = useState<boolean>(false);
  const [likeCount, setLikeCount] = useState<number>(1420);
  const [showHeartAnim, setShowHeartAnim] = useState<boolean>(false);
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

  // Sheets / Drawers
  const [showEpisodeSheet, setShowEpisodeSheet] = useState<boolean>(false);
  const [showCommentSheet, setShowCommentSheet] = useState<boolean>(false);
  const [comments, setComments] = useState<{ id: string; user: string; text: string; time: string; likes: number }[]>([
    { id: '1', user: 'Camille_Drama', text: 'Impossible de m’arrêter ! Le retournement de situation à l’épisode 4 est dingue.', time: 'Il y a 10m', likes: 24 },
    { id: '2', user: 'Julien92', text: 'La VF est super bien doublée, on dirait une vraie série.', time: 'Il y a 25m', likes: 18 },
    { id: '3', user: 'Sarah_Love', text: 'Le CEO est trop charismatique, vivement la suite !', time: 'Il y a 1h', likes: 9 },
  ]);
  const [newComment, setNewComment] = useState<string>('');

  // DramaBox Ads / Monetization Gate
  const [isPaidMonetizationActive, setIsPaidMonetizationActive] = useState<boolean>(false);
  const [freeEpisodesCount, setFreeEpisodesCount] = useState<number>(10);
  const [unlockedEpisodes, setUnlockedEpisodes] = useState<Set<number>>(new Set());

  const isEpisodeUnlocked = !isPaidMonetizationActive || isVip || currentEpNum <= freeEpisodesCount || unlockedEpisodes.has(currentEpNum);
  const [isWatchingAd, setIsWatchingAd] = useState<boolean>(false);
  const [adCountdown, setAdCountdown] = useState<number>(5);

  // ─── 100% BACKOFFICE CONTROLLED SHORTS ADS SYSTEM ───
  const shortsAds = adConfig?.shortsAds;
  // If user is VIP, areAdsActive is strictly FALSE (100% Zero Ads)
  const areAdsActive = !isVip && Boolean(adConfig?.enabled ?? true) && Boolean(shortsAds?.enabled ?? true);

  // Interstitial Ad State (Triggered between episodes according to frequency)
  const [showInterstitialAd, setShowInterstitialAd] = useState<boolean>(false);
  const [interstitialCountdown, setInterstitialCountdown] = useState<number>(shortsAds?.skipDelaySeconds ?? 5);
  const [canSkipInterstitial, setCanSkipInterstitial] = useState<boolean>(false);
  const [pendingTargetEp, setPendingTargetEp] = useState<number | null>(null);

  // Mid-Roll Ad State (Triggered during episode playback)
  const [showMidRollAd, setShowMidRollAd] = useState<boolean>(false);
  const [midRollCountdown, setMidRollCountdown] = useState<number>(shortsAds?.skipDelaySeconds ?? 5);
  const [canSkipMidRoll, setCanSkipMidRoll] = useState<boolean>(false);
  const midRollTriggeredForEpRef = useRef<number | null>(null);

  // In-Player Closeable VIP Modal State (does NOT kick the user out of the player)
  const [isVipModalOpen, setIsVipModalOpen] = useState<boolean>(false);

  // Interstitial countdown ticker
  useEffect(() => {
    if (!showInterstitialAd) return;
    const interval = setInterval(() => {
      setInterstitialCountdown((prev) => {
        if (prev <= 1) {
          setCanSkipInterstitial(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [showInterstitialAd]);

  // Mid-roll countdown ticker
  useEffect(() => {
    if (!showMidRollAd) return;
    const interval = setInterval(() => {
      setMidRollCountdown((prev) => {
        if (prev <= 1) {
          setCanSkipMidRoll(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [showMidRollAd]);

  // Setup video stream on drama / episode change (avec résolution dynamique du flux distant)
  useEffect(() => {
    if (!currentDrama) return;

    // Check if episode is locked
    if (!isEpisodeUnlocked) {
      if (videoRef.current) videoRef.current.pause();
      setIsPlaying(false);
      return;
    }

    let isCancelled = false;
    setIsBuffering(true);

    const flexWatchUrl = flexId
      ? `https://flextv.dramafren.org/index.php?page=watch&id=${flexId}&no=${currentEpNum}`
      : '';
    const dwWatchUrl = dramawaveId && sourcePlatform
      ? `https://${sourcePlatform}.dramafren.org/index.php?page=watch&id=${dramawaveId}&ep=${currentEpNum}&lang=${sourcePlatform === 'dramapops' ? 'fr' : 'fr-FR'}`
      : '';

    const rawCandidate =
      currentEpisode?.directVideoUrl ||
      currentEpisode?.servers?.[0]?.embedUrl ||
      (currentEpisode?.servers?.[0] as any)?.url ||
      '';
    const candidateUrl =
      (rawCandidate && !rawCandidate.includes('/sample.mp4') ? rawCandidate : '') ||
      dwWatchUrl ||
      flexWatchUrl ||
      '';

    // Build ordered list of backup server URLs for silent failover
    const allCandidates: string[] = [];
    const pushCandidate = (u?: string) => {
      if (u && u.startsWith('http') && !u.includes('/sample.mp4') && !allCandidates.includes(u)) {
        allCandidates.push(u);
      }
    };
    pushCandidate(candidateUrl);
    for (const srv of currentEpisode?.servers || []) {
      pushCandidate(srv.embedUrl || (srv as any).url);
    }
    if (dwWatchUrl) {
      pushCandidate(dwWatchUrl);
      pushCandidate(`${dwWatchUrl}&server=2`);
      pushCandidate(`${dwWatchUrl}&server=3`);
    }
    if (flexWatchUrl) {
      pushCandidate(flexWatchUrl);
      pushCandidate(`${flexWatchUrl}&server=2`);
      pushCandidate(`${flexWatchUrl}&server=3`);
    }
    candidateUrlsRef.current = allCandidates;
    currentCandidateIdxRef.current = 0;

    const baseApi = getBaseApiUrl();

    const playStream = (url: string) => {
      if (isCancelled || !videoRef.current) return;
      setIsBuffering(false);
      const video = videoRef.current;

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      if (url.includes('.m3u8')) {
        if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
          hlsRef.current = hls;
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            video.currentTime = 0;
            video.play().catch(() => {});
            setIsPlaying(true);
          });
          hls.on(Hls.Events.ERROR, (_, errData) => {
            if (errData.fatal) {
              if (errData.type === Hls.ErrorTypes.NETWORK_ERROR || errData.type === Hls.ErrorTypes.MEDIA_ERROR) {
                hls.destroy();
                tryNextBackupServer();
              } else {
                hls.destroy();
                tryNextBackupServer();
              }
            }
          });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = url;
          video.currentTime = 0;
          video.play().catch(() => {});
          setIsPlaying(true);
        }
      } else {
        if (video.src !== url) {
          video.src = url;
        }
        video.currentTime = 0;
        video.play().catch(() => {});
        setIsPlaying(true);
      }
    };

    const tryNextBackupServer = async () => {
      if (isCancelled) return;
      for (let i = currentCandidateIdxRef.current + 1; i < candidateUrlsRef.current.length; i++) {
        currentCandidateIdxRef.current = i;
        const u = candidateUrlsRef.current[i];
        try {
          if (u.includes('.m3u8') || u.includes('.mp4')) {
            playStream(`${baseApi}/api/proxy-stream?url=${encodeURIComponent(u)}`);
            return;
          }
          const res = await fetch(`${baseApi}/api/stream-url?url=${encodeURIComponent(u)}`);
          const data = await res.json();
          if (isCancelled) return;
          if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4')) {
            const streamToPlay = data.proxyUrl ? `${baseApi}${data.proxyUrl}` : data.streamUrl;
            playStream(streamToPlay);
            return;
          }
        } catch {
          // silently try next server
        }
      }
      if (!isCancelled) setIsBuffering(false);
    };

    // Resolve first working server from candidateUrlsRef
    (async () => {
      if (allCandidates.length === 0) {
        setIsBuffering(false);
        return;
      }
      for (let i = 0; i < allCandidates.length; i++) {
        if (isCancelled) return;
        currentCandidateIdxRef.current = i;
        const u = allCandidates[i];
        if (u.includes('.m3u8') || u.includes('.mp4')) {
          playStream(`${baseApi}/api/proxy-stream?url=${encodeURIComponent(u)}`);
          return;
        }
        try {
          const res = await fetch(`${baseApi}/api/stream-url?url=${encodeURIComponent(u)}`);
          const data = await res.json();
          if (isCancelled) return;
          if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4')) {
            const streamToPlay = data.proxyUrl ? `${baseApi}${data.proxyUrl}` : data.streamUrl;
            playStream(streamToPlay);
            return;
          }
        } catch {
          // try next server
        }
      }
      if (!isCancelled) setIsBuffering(false);
    })();

    return () => {
      isCancelled = true;
    };
  }, [currentDramaIndex, currentEpNum, isEpisodeUnlocked]);

  // Video event handlers
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 0;
    setCurrentTime(cur);
    setDuration(dur);

    // Mid-Roll Trigger (100% Backoffice configured timing)
    const midRollSeconds = shortsAds?.midRollSeconds ?? 25;
    if (
      areAdsActive &&
      !showInterstitialAd &&
      !showMidRollAd &&
      dur > 20 &&
      cur >= midRollSeconds &&
      midRollTriggeredForEpRef.current !== currentEpNum
    ) {
      midRollTriggeredForEpRef.current = currentEpNum;
      videoRef.current.pause();
      setIsPlaying(false);
      setMidRollCountdown(shortsAds?.skipDelaySeconds ?? 5);
      setCanSkipMidRoll(false);
      setShowMidRollAd(true);
    }
  };

  const handleEnded = () => {
    // Auto-advance automatique à la fin de l'épisode sans intervention manuelle (ex: Ép. 1 -> Ép. 2)
    if (currentEpNum < totalEpCount) {
      handleSelectEpisode(currentEpNum + 1);
    }
  };

  const togglePlayPause = () => {
    if (!videoRef.current || !isEpisodeUnlocked) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleDoubleTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsLiked(true);
    setLikeCount((prev) => prev + (isLiked ? 0 : 1));
    setShowHeartAnim(true);
    setTimeout(() => setShowHeartAnim(false), 900);
  };

  const executeEpisodeSwitch = (epNum: number) => {
    setCurrentTime(0);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
    setCurrentEpNum(epNum);
    setShowEpisodeSheet(false);
    setIsPlaying(true);
    resetControlsTimeout();
  };

  const handleSelectEpisode = (epNum: number) => {
    if (epNum === currentEpNum) return;

    // Check if Interstitial Ad should trigger (every N episodes)
    const freq = shortsAds?.interstitialFrequency ?? 2;
    const shouldTriggerInterstitial = areAdsActive && epNum > 1 && (epNum % freq === 0);

    if (shouldTriggerInterstitial) {
      if (videoRef.current) videoRef.current.pause();
      setIsPlaying(false);
      setPendingTargetEp(epNum);
      setInterstitialCountdown(shortsAds?.skipDelaySeconds ?? 5);
      setCanSkipInterstitial(false);
      setShowInterstitialAd(true);
      setShowEpisodeSheet(false);
      return;
    }

    executeEpisodeSwitch(epNum);
  };

  const handleSkipInterstitial = () => {
    setShowInterstitialAd(false);
    const target = pendingTargetEp || (currentEpNum + 1);
    setPendingTargetEp(null);
    executeEpisodeSwitch(target);
  };

  const handleSkipMidRoll = () => {
    setShowMidRollAd(false);
    if (videoRef.current) {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  // Rewarded Ad to Unlock Episode
  const handleWatchAdToUnlock = () => {
    setIsWatchingAd(true);
    setAdCountdown(5);
    const interval = setInterval(() => {
      setAdCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsWatchingAd(false);
          setUnlockedEpisodes((s) => new Set([...s, currentEpNum]));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Switch Dramas (Swipe Up / Down or Switch buttons)
  const handleNextDrama = () => {
    if (currentDramaIndex < dramas.length - 1) {
      setCurrentDramaIndex(currentDramaIndex + 1);
      setCurrentEpNum(1);
    }
  };

  const handlePrevDrama = () => {
    if (currentDramaIndex > 0) {
      setCurrentDramaIndex(currentDramaIndex - 1);
      setCurrentEpNum(1);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setComments([
      {
        id: String(Date.now()),
        user: 'Moi',
        text: newComment.trim(),
        time: 'À l’instant',
        likes: 0,
      },
      ...comments,
    ]);
    setNewComment('');
  };

  return (
    <div className="relative w-full h-[100dvh] sm:h-[900px] bg-black text-white overflow-hidden select-none flex flex-col justify-between">
      {/* 1. NATIVE VERTICAL 9:16 VIDEO PLAYER */}
      <div
        className="absolute inset-0 flex items-center justify-center cursor-pointer bg-black"
        onClick={() => {
          if (!showControls) {
            resetControlsTimeout();
          } else {
            togglePlayPause();
            resetControlsTimeout();
          }
        }}
        onDoubleClick={handleDoubleTap}
        onTouchStart={resetControlsTimeout}
        onMouseMove={resetControlsTimeout}
      >
        <video
          ref={videoRef}
          playsInline
          muted={isMuted}
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onEnded={handleEnded}
          onError={() => {
            const baseApi = getBaseApiUrl();
            const nextIdx = currentCandidateIdxRef.current + 1;
            if (nextIdx < candidateUrlsRef.current.length) {
              currentCandidateIdxRef.current = nextIdx;
              const u = candidateUrlsRef.current[nextIdx];
              if (u.includes('.m3u8') || u.includes('.mp4')) {
                if (videoRef.current) {
                  videoRef.current.src = `${baseApi}/api/proxy-stream?url=${encodeURIComponent(u)}`;
                  videoRef.current.play().catch(() => {});
                }
              } else {
                fetch(`${baseApi}/api/stream-url?url=${encodeURIComponent(u)}`)
                  .then((r) => r.json())
                  .then((d) => {
                    if (d.success && d.streamUrl && !d.streamUrl.includes('/sample.mp4') && videoRef.current) {
                      videoRef.current.src = d.proxyUrl ? `${baseApi}${d.proxyUrl}` : d.streamUrl;
                      videoRef.current.play().catch(() => {});
                    }
                  })
                  .catch(() => {});
              }
            }
          }}
          className="w-full h-full object-cover"
        />

        {/* Double-tap Heart Animation */}
        {showHeartAnim && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30 animate-ping">
            <Heart className="w-24 h-24 text-rose-500 fill-current drop-shadow-[0_0_20px_rgba(244,63,94,0.8)]" />
          </div>
        )}

        {/* Center Pause Indicator */}
        {!isPlaying && isEpisodeUnlocked && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center border border-white/20">
              <Play className="w-8 h-8 fill-current ml-1 text-white" />
            </div>
          </div>
        )}

        {/* Buffering Spinner */}
        {isBuffering && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="w-10 h-10 rounded-full border-4 border-rose-500/20 border-t-rose-500 animate-spin" />
          </div>
        )}
      </div>

      {/* 2. TOP HEADER (OVERLAY) - Disparaît après 3.5s d'inactivité */}
      <div
        className={`relative z-20 flex items-center justify-between p-3.5 pt-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent transition-all duration-300 ${
          showControls ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-4 pointer-events-none'
        }`}
      >
        <button
          onClick={onBack}
          className="p-2 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/70 active:scale-95 transition-transform shrink-0"
          title="Retour"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 max-w-[65%] truncate">
          <span className="text-xs font-black text-white truncate drop-shadow">
            {currentDrama?.title}
          </span>

          {/* Episode Selector Pill */}
          <button
            onClick={() => {
              resetControlsTimeout();
              setShowEpisodeSheet(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-bold active:scale-95 transition-transform shrink-0"
          >
            <span>Ép. {currentEpNum}/{totalEpCount}</span>
            <ChevronDown className="w-3 h-3 text-slate-300" />
          </button>

          {/* Audio Badge */}
          <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-black font-black text-[9px] shrink-0">
            {currentDrama?.language || 'VF'}
          </span>
        </div>

        <button
          onClick={() => {
            resetControlsTimeout();
            setIsMuted(!isMuted);
          }}
          className="p-2 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/70 active:scale-95 transition-transform shrink-0"
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* 3. RIGHT ACTION RAIL (DRAMABOX / TIKTOK STYLE) - Disparaît après 3.5s d'inactivité */}
      <div
        className={`relative z-20 self-end flex flex-col items-center gap-4 pr-3 pb-24 transition-all duration-300 ${
          showControls ? 'opacity-100 translate-x-0 pointer-events-auto' : 'opacity-0 translate-x-4 pointer-events-none'
        }`}
      >
        {/* Like */}
        <button
          onClick={() => {
            resetControlsTimeout();
            setIsLiked(!isLiked);
            setLikeCount((prev) => prev + (isLiked ? -1 : 1));
          }}
          className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform"
        >
          <div className={`p-2.5 rounded-full backdrop-blur-md ${isLiked ? 'bg-rose-500/20 text-rose-500' : 'bg-black/50 text-white'}`}>
            <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} />
          </div>
          <span className="text-[10px] font-bold drop-shadow">{likeCount}</span>
        </button>

        {/* Favorite */}
        <button
          onClick={() => {
            resetControlsTimeout();
            setIsFavorite(!isFavorite);
          }}
          className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform"
        >
          <div className={`p-2.5 rounded-full backdrop-blur-md ${isFavorite ? 'bg-amber-400/20 text-amber-400' : 'bg-black/50 text-white'}`}>
            <Star className={`w-6 h-6 ${isFavorite ? 'fill-current' : ''}`} />
          </div>
          <span className="text-[10px] font-bold drop-shadow">Favoris</span>
        </button>

        {/* Commentaires */}
        <button
          onClick={() => {
            resetControlsTimeout();
            setShowCommentSheet(true);
          }}
          className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform"
        >
          <div className="p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white">
            <MessageSquare className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold drop-shadow">{comments.length}</span>
        </button>

        {/* Episodes Drawer Button */}
        <button
          onClick={() => {
            resetControlsTimeout();
            setShowEpisodeSheet(true);
          }}
          className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform"
        >
          <div className="p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white">
            <ListVideo className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold drop-shadow">Épisodes</span>
        </button>

        {/* Share Button (ouvre le modal riche de partage réseaux sociaux avec miniature) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            resetControlsTimeout();
            setIsShareModalOpen(true);
          }}
          className="flex flex-col items-center gap-0.5 active:scale-90 transition-transform"
        >
          <div className="p-2.5 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-rose-500/30">
            <Share2 className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-bold drop-shadow">Partager</span>
        </button>
      </div>

      {/* 3.5 SLIM VIP BANNER (Pousser les utilisateurs à passer en mode VIP) */}
      {areAdsActive && (shortsAds?.bannerAd?.enabled ?? true) && !showInterstitialAd && !showMidRollAd && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setIsVipModalOpen(true);
          }}
          className="relative z-20 mx-3 mb-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-purple-500/25 border border-amber-400/40 backdrop-blur-md flex items-center justify-between gap-2 shadow-xl cursor-pointer active:scale-98 transition-transform"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-bounce" />
            <span className="text-[10px] font-bold text-amber-200 truncate">
              {shortsAds?.bannerAd?.text || "⚡ Passez VIP pour débloquer tous les épisodes sans pub"}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsVipModalOpen(true);
            }}
            className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-black font-black text-[9.5px] shrink-0 active:scale-95 shadow cursor-pointer"
          >
            {shortsAds?.bannerAd?.ctaText || "Devenir VIP"}
          </button>
        </div>
      )}

      {/* 4. BOTTOM OVERLAY: DRAMA INFO + SCRUBBER TIMELINE - Disparaît après 3.5s d'inactivité */}
      <div
        className={`relative z-20 p-3.5 pb-6 bg-gradient-to-t from-black via-black/80 to-transparent space-y-2 transition-all duration-300 ${
          showControls ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
        onTouchStart={resetControlsTimeout}
      >
        {/* Title and Short Synopsis */}
        <div className="max-w-[75%] space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.2 rounded bg-rose-500 text-black font-black text-[9px] uppercase">
              Shorts
            </span>
            <h3 className="text-sm font-black text-white truncate drop-shadow">
              {currentDrama?.title}
            </h3>
          </div>
          <p className="text-[11px] text-slate-300 line-clamp-1 drop-shadow">
            Épisode {currentEpNum} : {currentDrama?.genres?.join(', ') || 'Romance & Drame'}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono font-bold text-slate-300">
            {Math.floor(currentTime / 60)}:{String(Math.floor(currentTime % 60)).padStart(2, '0')}
          </span>
          <div className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 rounded-full"
              style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
            />
          </div>
          <span className="text-[10px] font-mono font-bold text-slate-300">
            {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}
          </span>
        </div>

        {/* Episode Quick Switcher Buttons */}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={() => currentEpNum > 1 && handleSelectEpisode(currentEpNum - 1)}
            disabled={currentEpNum <= 1}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold disabled:opacity-40"
          >
            <SkipBack className="w-3.5 h-3.5" />
            <span>Ép. Précédent</span>
          </button>

          <button
            onClick={() => currentEpNum < totalEpCount && handleSelectEpisode(currentEpNum + 1)}
            disabled={currentEpNum >= totalEpCount}
            className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-black font-black text-xs disabled:opacity-40 shadow-lg shadow-rose-500/30"
          >
            <span>Ép. Suivant</span>
            <SkipForward className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 5. DRAMABOX MONETIZATION / LOCKED EPISODE OVERLAY */}
      {!isEpisodeUnlocked && !isWatchingAd && (
        <div className="absolute inset-0 z-40 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-400 shadow-xl shadow-rose-500/30 animate-pulse">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-1 max-w-xs">
            <h3 className="text-lg font-black text-white">Épisode {currentEpNum} Verrouillé</h3>
            <p className="text-xs text-slate-300">
              Les {freeEpisodesCount} premiers épisodes sont offerts. Choisissez une option pour débloquer cet épisode :
            </p>
          </div>

          <div className="w-full max-w-xs space-y-2.5 pt-2">
            {/* Option 1: Watch Ad (5s) */}
            <button
              onClick={handleWatchAdToUnlock}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:brightness-110 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Regarder 1 pub pour débloquer (5s)</span>
            </button>

            {/* Option 2: Pass VIP Illimité */}
            <button
              onClick={onOpenVip}
              className="w-full py-3 px-4 rounded-xl bg-[#141a26] border border-amber-400/40 hover:border-amber-400 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <Crown className="w-4 h-4 fill-current text-amber-400" />
              <span>Débloquer tous les épisodes (Pass VIP)</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. REWARDED AD PLAYING OVERLAY (5s COUNTDOWN) */}
      {isWatchingAd && (
        <div className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="px-3 py-1 rounded-full bg-amber-400 text-black font-black text-xs">
            Sponsor Koda Shorts
          </div>
          <div className="w-20 h-20 rounded-full border-4 border-rose-500/20 border-t-rose-500 flex items-center justify-center animate-spin">
            <span className="text-2xl font-black text-white">{adCountdown}</span>
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-black text-white">Publicité récompensée en cours</h4>
            <p className="text-xs text-slate-400">
              Déblocage automatique de l'épisode {currentEpNum} dans {adCountdown} seconde{adCountdown > 1 ? 's' : ''}...
            </p>
          </div>
        </div>
      )}

      {/* 7. EPISODES BOTTOM SHEET (SLIDE-UP DRAWER) */}
      {showEpisodeSheet && (
        <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="w-full bg-[#111622] rounded-t-3xl border-t border-white/10 p-4 max-h-[70vh] flex flex-col space-y-3 animate-slideUp">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div>
                <h3 className="text-sm font-black text-white">{currentDrama?.title}</h3>
                <p className="text-xs text-slate-400">Total : {totalEpCount} épisodes courts</p>
              </div>
              <button
                onClick={() => setShowEpisodeSheet(false)}
                className="p-1 rounded-full bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Grid of episodes */}
            <div className="flex-1 overflow-y-auto no-scrollbar grid grid-cols-5 gap-2 py-2">
              {episodesList.map((ep) => {
                const isSelected = ep.episodeNumber === currentEpNum;
                const isUnlocked = !isPaidMonetizationActive || isVip || ep.episodeNumber <= freeEpisodesCount || unlockedEpisodes.has(ep.episodeNumber) || ep.isFree;

                return (
                  <button
                    key={ep.id}
                    onClick={() => handleSelectEpisode(ep.episodeNumber)}
                    className={`relative aspect-square rounded-xl flex flex-col items-center justify-center font-bold text-xs transition-all active:scale-95 border ${
                      isSelected
                        ? 'bg-rose-500 text-black border-rose-400 shadow-md shadow-rose-500/40'
                        : isUnlocked
                        ? 'bg-[#182030] text-white border-white/10 hover:border-white/20'
                        : 'bg-black/60 text-slate-500 border-white/5'
                    }`}
                  >
                    <span>{ep.episodeNumber}</span>
                    {ep.episodeNumber > freeEpisodesCount && (
                      <Unlock className={`w-2.5 h-2.5 absolute top-1 right-1 ${isUnlocked ? 'text-emerald-400' : 'text-amber-400'}`} />
                    )}
                    {ep.isFree && !isSelected && (
                      <span className="absolute bottom-0.5 text-[7px] text-emerald-400 font-bold uppercase">
                        Gratuit
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 8. COMMENTS BOTTOM SHEET (SLIDE-UP DRAWER) */}
      {showCommentSheet && (
        <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="w-full bg-[#111622] rounded-t-3xl border-t border-white/10 p-4 max-h-[60vh] flex flex-col space-y-3 animate-slideUp">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <h3 className="text-sm font-black text-white">Commentaires ({comments.length})</h3>
              <button
                onClick={() => setShowCommentSheet(false)}
                className="p-1 rounded-full bg-white/10 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2.5">
              {comments.map((c) => (
                <div key={c.id} className="p-2.5 rounded-xl bg-white/5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-400">{c.user}</span>
                    <span className="text-[10px] text-slate-500">{c.time}</span>
                  </div>
                  <p className="text-xs text-slate-200">{c.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2 pt-2 border-t border-white/10">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Votre avis sur cet épisode..."
                className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-500 text-black font-black text-xs shrink-0 active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 9. MODAL DE PARTAGE RÉSEAUX SOCIAUX AVEC APERÇU MINIATURE & TITRE */}
      <ShareDramaModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        drama={currentDrama}
        episodeNumber={currentEpNum}
      />

      {/* ─── 10. INTERSTITIAL AD OVERLAY (ENTRE ÉPISODES) ─── */}
      {showInterstitialAd && (
        <div className="absolute inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6 select-none animate-in fade-in duration-200">
          {/* Background Poster Blur */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
            <img
              src={shortsAds?.poster || currentDrama?.poster}
              alt=""
              className="w-full h-full object-cover blur-xl scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-black" />
          </div>

          {/* Top Bar: Sponsor Label + Skip Timer */}
          <div className="relative z-10 flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Sponsorisé • {shortsAds?.title || 'Koda Shorts'}</span>
            </div>

            {canSkipInterstitial ? (
              <button
                onClick={handleSkipInterstitial}
                className="px-3.5 py-1.5 rounded-full bg-white text-black font-black text-xs flex items-center gap-1 shadow-xl hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
              >
                <span>Passer l'annonce</span>
                <SkipForward className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <div className="px-3 py-1 rounded-full bg-black/70 border border-white/20 text-white font-mono text-[11px] font-bold">
                Passer dans {interstitialCountdown}s
              </div>
            )}
          </div>

          {/* Center Card: VIP Pitch & Value Proposition */}
          <div className="relative z-10 max-w-sm mx-auto w-full text-center space-y-4 my-auto p-5 rounded-3xl bg-[#121622]/90 border border-amber-500/30 backdrop-blur-xl shadow-2xl">
            {/* Animated VIP Crown */}
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-amber-500/30 to-orange-500/20 border border-amber-400/40 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Crown className="w-8 h-8 text-amber-400 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight leading-snug">
                {shortsAds?.title || 'Pass VIP Koda - Zéro Publicité'}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {shortsAds?.subtitle || 'Passez en mode VIP pour profiter de tous les Shorts en illimité et sans aucune coupure pub !'}
              </p>
            </div>

            {/* VIP Perks Pills */}
            <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-amber-300">
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30">✓ 0 Publicité</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">✓ Tous Épisodes</span>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">✓ 4K Ultra HD</span>
            </div>

            {/* Big Action Button: Open In-Player VIP Modal */}
            <button
              onClick={() => {
                setShowInterstitialAd(false);
                setIsVipModalOpen(true);
              }}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-110 active:scale-95 text-black font-extrabold text-xs shadow-xl shadow-amber-500/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Crown className="w-4 h-4 fill-current text-black" />
              <span>{shortsAds?.vipCtaText || '👑 Passer VIP (Supprimer les pubs)'}</span>
            </button>
          </div>

          {/* Bottom Info: Episode about to start */}
          <div className="relative z-10 text-center pb-2">
            <p className="text-[11px] text-slate-400">
              Épisode {pendingTargetEp || (currentEpNum + 1)} en attente...
            </p>
          </div>
        </div>
      )}

      {/* ─── 11. MID-ROLL AD OVERLAY (PENDANT LA LECTURE) ─── */}
      {showMidRollAd && (
        <div className="absolute inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6 select-none animate-in fade-in duration-200">
          {/* Background Poster Blur */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
            <img
              src={shortsAds?.poster || currentDrama?.poster}
              alt=""
              className="w-full h-full object-cover blur-xl scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/60 to-black" />
          </div>

          {/* Top Bar: Sponsor Label + Skip Timer */}
          <div className="relative z-10 flex items-center justify-between pt-2">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-black uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-rose-400" />
              <span>Coupure Publicitaire • Koda</span>
            </div>

            {canSkipMidRoll ? (
              <button
                onClick={handleSkipMidRoll}
                className="px-3.5 py-1.5 rounded-full bg-white text-black font-black text-xs flex items-center gap-1 shadow-xl hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
              >
                <span>Reprendre la vidéo</span>
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </button>
            ) : (
              <div className="px-3 py-1 rounded-full bg-black/70 border border-white/20 text-white font-mono text-[11px] font-bold">
                Passer dans {midRollCountdown}s
              </div>
            )}
          </div>

          {/* Center Card: Mid-Roll Pitch */}
          <div className="relative z-10 max-w-sm mx-auto w-full text-center space-y-4 my-auto p-5 rounded-3xl bg-[#121622]/90 border border-amber-500/30 backdrop-blur-xl shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-amber-500/30 to-orange-500/20 border border-amber-400/40 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Crown className="w-7 h-7 text-amber-400 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight leading-snug">
                Envie de regarder sans coupure ?
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Rejoignez le mode VIP pour désactiver immédiatement toutes les publicités et profiter d'une lecture ininterrompue.
              </p>
            </div>

            <button
              onClick={() => {
                setShowMidRollAd(false);
                setIsVipModalOpen(true);
              }}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-110 active:scale-95 text-black font-extrabold text-xs shadow-xl shadow-amber-500/30 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Crown className="w-4 h-4 fill-current text-black" />
              <span>{shortsAds?.vipCtaText || '👑 Passer VIP (Supprimer toutes les pubs)'}</span>
            </button>
          </div>

          {/* Bottom */}
          <div className="relative z-10 text-center pb-2">
            <p className="text-[11px] text-slate-400">
              Lecture de l'épisode {currentEpNum} en pause
            </p>
          </div>
        </div>
      )}

      {/* ─── 12. CLOSEABLE IN-PLAYER VIP MODAL (NE QUITTE PAS LE LECTEUR) ─── */}
      {isVipModalOpen && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end select-none animate-in fade-in duration-200">
          <div className="w-full bg-[#111622] rounded-t-3xl border-t border-amber-500/40 p-5 max-h-[85vh] flex flex-col space-y-4 shadow-2xl">
            {/* Modal Header with Close Button ✕ */}
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-400 to-orange-500 flex items-center justify-center text-black font-black">
                  <Crown className="w-4 h-4 fill-current" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Pass VIP Koda</h3>
                  <p className="text-[10px] text-amber-300 font-bold">100% Sans Pub • 4K Illimitée</p>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsVipModalOpen(false);
                  if (videoRef.current && isPlaying) {
                    videoRef.current.play().catch(() => {});
                  }
                }}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Fermer et reprendre"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Value Proposition */}
            <div className="space-y-2 text-xs text-slate-300">
              <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border border-amber-500/30 space-y-1">
                <div className="flex items-center gap-1.5 font-black text-white text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Avantages Exclusifs VIP :</span>
                </div>
                <ul className="text-[11px] text-slate-300 space-y-1 pt-1">
                  <li className="flex items-center gap-1.5">
                    <span className="text-emerald-400 font-bold">✓</span>
                    <span><strong>0 Publicité</strong> : Suppression de tous les interstitiels et coupures</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="text-emerald-400 font-bold">✓</span>
                    <span><strong>Tous les Épisodes Débloqués</strong> immédiatement</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <span className="text-emerald-400 font-bold">✓</span>
                    <span><strong>Lecture 4K Ultra-Fluide</strong> avec bande passante dédiée</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Quick Action: Activer le Pass VIP Immédiatement */}
            <div className="space-y-2 pt-1">
              <button
                onClick={() => {
                  try {
                    localStorage.setItem('swimbox_is_vip', 'true');
                  } catch {}
                  setIsVipModalOpen(false);
                  onOpenVip();
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-110 active:scale-95 text-black font-black text-xs shadow-xl shadow-amber-500/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Crown className="w-4 h-4 fill-current text-black" />
                <span>Activer le Pass VIP & Supprimer les Pubs</span>
              </button>

              <button
                onClick={() => {
                  setIsVipModalOpen(false);
                  if (videoRef.current) {
                    videoRef.current.play().catch(() => {});
                    setIsPlaying(true);
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs flex items-center justify-center cursor-pointer"
              >
                <span>Continuer avec publicités</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
