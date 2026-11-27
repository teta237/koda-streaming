import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  FastForward,
  Server,
  Settings,
  ChevronRight,
  Tv,
  Check,
  X,
  HelpCircle,
  PictureInPicture,
  Film,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
  Megaphone,
  Loader2,
  SkipForward,
  Layers,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import Hls from 'hls.js';
import { MediaItem, ServerSource, Episode, AdSettings } from '../types/streaming';
import { safeJsonStringify } from '../utils/safeJson';

/**
 * Validates if a given URL is a real direct HTML5 media stream (.mp4, .m3u8, etc.)
 * Returns false for iframe embed URLs, HTML pages, or PHP scripts.
 */
export function isDirectPlayableMedia(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const cleanUrl = url.trim().split('?')[0].toLowerCase();

  // Explicitly reject embed links, web pages, or host scripts
  if (
    cleanUrl.endsWith('.html') ||
    cleanUrl.endsWith('.htm') ||
    cleanUrl.endsWith('.php') ||
    cleanUrl.includes('/embed') ||
    cleanUrl.includes('embed-') ||
    cleanUrl.includes('vidzy.') ||
    cleanUrl.includes('fsvid.') ||
    cleanUrl.includes('uqload.') ||
    cleanUrl.includes('voe.') ||
    cleanUrl.includes('dood.') ||
    cleanUrl.includes('trakx.lol') ||
    cleanUrl.includes('kokoflix.lol') ||
    cleanUrl.includes('streamtape.') ||
    cleanUrl.includes('vidoza.') ||
    cleanUrl.includes('upstream.')
  ) {
    return false;
  }

  // Accept valid direct video extensions or known sample video CDNs
  return (
    cleanUrl.endsWith('.mp4') ||
    cleanUrl.endsWith('.webm') ||
    cleanUrl.endsWith('.m3u8') ||
    cleanUrl.endsWith('.ogg') ||
    cleanUrl.endsWith('.mov') ||
    url.includes('commondatastorage.googleapis.com') ||
    url.includes('storage.googleapis.com') ||
    url.startsWith('blob:')
  );
}

// In-memory stream cache for instant playback without redundant network roundtrips
const streamUrlCache = new Map<string, { streamUrl: string; proxyUrl?: string }>();

function getClientServerScore(s: ServerSource): number {
  if (!s) return 0;
  const host = (s.host || s.name || '').toLowerCase();
  const lang = (s.language || s.name || '').toUpperCase();
  const isVF = lang.includes('VF') && !lang.includes('VOSTFR');
  const isVOSTFR = lang.includes('VOSTFR');

  let score = 100;
  // Host priority
  if (host.includes('vidzy')) score = 1000;
  else if (host.includes('direct') || (s.embedUrl && (s.embedUrl.includes('.mp4') || s.embedUrl.includes('.m3u8')))) score = 800;
  else if (host.includes('voe')) score = 500;
  else if (host.includes('fsvid') || host.includes('premium')) score = 400;
  else if (host.includes('filmoon') || host.includes('upstream') || host.includes('supervideo')) score = 300;
  else if (host.includes('dood')) score = 150;
  else if (host.includes('uqload')) score = 100; // Embedder wall
  else if (host.includes('netu') || host.includes('mxdrop')) score = 50; // Cloudflare captcha wall

  // Audio preference bonus
  if (isVF) score += 100;
  else if (isVOSTFR) score += 50;

  return score;
}

function sortActiveServers(servers: ServerSource[]): ServerSource[] {
  if (!Array.isArray(servers)) return [];
  return [...servers].sort((a, b) => getClientServerScore(b) - getClientServerScore(a));
}

const DEFAULT_AD_CONFIG: AdSettings = {
  enabled: true,
  preRoll: {
    enabled: false,
    title: 'Partenaire Officiel',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    poster: 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=1200&auto=format&fit=crop&q=80',
    targetUrl: 'https://cinestream.fr',
    skipDelaySeconds: 5,
    durationSeconds: 15
  },
  pauseBanner: {
    enabled: true,
    title: 'Offre Spéciale Partenaire',
    subtitle: 'Profitez d\'une qualité Ultra HD et d\'une expérience sans interruption',
    imageUrl: 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=800&auto=format&fit=crop&q=80',
    targetUrl: 'https://cinestream.fr',
    ctaText: 'En savoir plus'
  },
  bottomOverlay: {
    enabled: true,
    text: 'Sponsorisé • Profitez de notre application mobile',
    linkText: 'Découvrir',
    targetUrl: 'https://cinestream.fr'
  }
};

interface CustomPlayerProps {
  media: MediaItem;
  initialEpisode?: Episode;
  onClose?: () => void;
  onNextEpisode?: () => void;
  isEmbedded?: boolean;
}

export const CustomPlayer: React.FC<CustomPlayerProps> = ({
  media,
  initialEpisode,
  onClose,
  onNextEpisode,
  isEmbedded = false,
}) => {
  const [currentEpisode, setCurrentEpisode] = useState<Episode | undefined>(() => {
    return initialEpisode || (media.seasons?.[0]?.episodes?.[0]);
  });

  // Synchronize if parent passes a new initialEpisode
  useEffect(() => {
    if (initialEpisode) {
      setCurrentEpisode(initialEpisode);
      const epServers = sortActiveServers(initialEpisode.servers || media.servers || []);
      if (epServers.length > 0) {
        setSelectedServer(epServers[0]);
      }
    }
  }, [
    initialEpisode?.id,
    initialEpisode?.episodeNumber,
    initialEpisode?.seasonNumber,
    initialEpisode?.servers?.[0]?.embedUrl,
    initialEpisode?.servers?.[0]?.id,
    initialEpisode?.title
  ]);

  const rawServers = currentEpisode?.servers || media.servers || [];
  const activeServers = React.useMemo(() => sortActiveServers(rawServers), [rawServers]);

  // Default server priority: ALWAYS choose VIDZY (VF) by default behind the scenes!
  const [selectedServer, setSelectedServer] = useState<ServerSource>(() => {
    if (activeServers.length > 0) return activeServers[0];

    return {
      id: 'default',
      name: 'Lecteur 1 (VF)',
      host: 'vidzy',
      quality: '1080p FHD',
      language: 'VF',
      embedUrl: 'https://vidzy.cc/embed-8cj4ppuibcfi.html',
      status: 'online',
      pingMs: 16
    };
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const adVideoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);

  // Next episode detection
  const nextEpisodeData = React.useMemo(() => {
    if (!media.seasons || media.seasons.length === 0 || !currentEpisode) return null;
    for (let sIdx = 0; sIdx < media.seasons.length; sIdx++) {
      const season = media.seasons[sIdx];
      const epIdx = season.episodes.findIndex(
        ep => ep.id === currentEpisode.id || ep.episodeNumber === currentEpisode.episodeNumber
      );
      if (epIdx !== -1) {
        if (epIdx + 1 < season.episodes.length) {
          return season.episodes[epIdx + 1];
        } else if (sIdx + 1 < media.seasons.length && media.seasons[sIdx + 1].episodes.length > 0) {
          return media.seasons[sIdx + 1].episodes[0];
        }
      }
    }
    return null;
  }, [media.seasons, currentEpisode]);

  const handleNextEpisode = () => {
    if (onNextEpisode) {
      onNextEpisode();
    }
    if (nextEpisodeData) {
      switchEpisodeAndSeason(nextEpisodeData);
    }
  };

  // Playback & UI state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showUnmuteHint, setShowUnmuteHint] = useState(false);
  const [requiresUserTapToPlay, setRequiresUserTapToPlay] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [selectedAudio, setSelectedAudio] = useState<'VF' | 'VOSTFR'>('VF');
  const [selectedQuality, setSelectedQuality] = useState<string>('1080p FHD');
  const [showControls, setShowControls] = useState(true);
  const [showServerMenu, setShowServerMenu] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showSeasonEpisodesModal, setShowSeasonEpisodesModal] = useState(false);
  const [playerActiveSeasonIdx, setPlayerActiveSeasonIdx] = useState<number>(() => {
    if (!media.seasons || media.seasons.length === 0) return 0;
    const sNum = currentEpisode?.seasonNumber;
    const foundIdx = media.seasons.findIndex(s => s.seasonNumber === sNum);
    return foundIdx !== -1 ? foundIdx : 0;
  });

  // Double-tap gesture indicators on mobile
  const [doubleTapFeedback, setDoubleTapFeedback] = useState<'left' | 'right' | null>(null);
  const lastTapRef = useRef<{ time: number; x: number }>({ time: 0, x: 0 });
  const doubleTapTimerRef = useRef<any>(null);

  // Keep playerActiveSeasonIdx in sync if currentEpisode season changes
  useEffect(() => {
    if (media.seasons && currentEpisode?.seasonNumber) {
      const idx = media.seasons.findIndex(s => s.seasonNumber === currentEpisode.seasonNumber);
      if (idx !== -1) {
        setPlayerActiveSeasonIdx(idx);
      }
    }
  }, [currentEpisode?.seasonNumber, media.seasons]);

  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [showSkipIntro, setShowSkipIntro] = useState(true);
  const [videoError, setVideoError] = useState<string | null>(null);

  // Stream Resolution & Native Player Mode
  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string | null>(null);
  const [proxyStreamUrl, setProxyStreamUrl] = useState<string | null>(null);
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(false);
  const [playerMode, setPlayerMode] = useState<'native' | 'embed'>('native');
  const [hasTriedProxy, setHasTriedProxy] = useState<boolean>(false);

  // Advertising state (administered via Back-Office)
  const [adConfig, setAdConfig] = useState<AdSettings>(() => {
    const saved = localStorage.getItem('cinestream_ad_config');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return DEFAULT_AD_CONFIG;
  });
  const [isShowingPreRoll, setIsShowingPreRoll] = useState(false);
  const [adTimeRemaining, setAdTimeRemaining] = useState(0);
  const [canSkipAd, setCanSkipAd] = useState(false);
  const [hasAdPlayedForSession, setHasAdPlayedForSession] = useState(false);
  const [showBottomAdBanner, setShowBottomAdBanner] = useState(true);

  // Auto-hide controls timeout
  const controlsTimeoutRef = useRef<any>(null);

  // Fetch ad configuration from server (configured in Back-Office)
  useEffect(() => {
    fetch('/api/ad-config')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.config) {
          setAdConfig(data.config);
          localStorage.setItem('cinestream_ad_config', safeJsonStringify(data.config));
        }
      })
      .catch(() => {});
  }, []);

  // Revision counter to force stream reload on episode/season switch
  const [streamRevision, setStreamRevision] = useState(0);

  // Safe Play and Pause helpers to prevent "The play() request was interrupted by a call to pause"
  const safePlay = async () => {
    if (!videoRef.current) return;
    setIsBuffering(true);
    setVideoError(null);
    try {
      if (playPromiseRef.current) {
        await playPromiseRef.current;
      }
      const p = videoRef.current.play();
      playPromiseRef.current = p;
      await p;
      setIsPlaying(true);
      setIsBuffering(false);
      setRequiresUserTapToPlay(false);
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        // Mobile browser blocked unmuted autoplay policy
        try {
          if (videoRef.current) {
            videoRef.current.muted = true;
            setIsMuted(true);
            const retryPromise = videoRef.current.play();
            playPromiseRef.current = retryPromise;
            await retryPromise;
            setIsPlaying(true);
            setIsBuffering(false);
            setShowUnmuteHint(true);
            setRequiresUserTapToPlay(false);
          }
        } catch {
          setIsPlaying(false);
          setIsBuffering(false);
          setRequiresUserTapToPlay(true);
        }
      } else {
        if (err.name !== 'AbortError' && !err.message?.includes('interrupted by a call to pause')) {
          console.warn('Playback error:', err);
        }
        setIsPlaying(false);
        setIsBuffering(false);
      }
    } finally {
      playPromiseRef.current = null;
    }
  };

  const safePause = async () => {
    if (!videoRef.current) return;
    if (playPromiseRef.current) {
      try {
        await playPromiseRef.current;
      } catch (_) {}
    }
    try {
      videoRef.current.pause();
    } catch (_) {}
    setIsPlaying(false);
    setIsBuffering(false);
  };

  // Switch episode and season reliably
  const switchEpisodeAndSeason = (ep: Episode, seasonIdx?: number) => {
    const sNum = ep.seasonNumber || (seasonIdx !== undefined && media.seasons?.[seasonIdx] ? media.seasons[seasonIdx].seasonNumber : (media.seasons?.[playerActiveSeasonIdx]?.seasonNumber || 1));
    const finalSeasonIdx = seasonIdx !== undefined ? seasonIdx : (media.seasons ? media.seasons.findIndex(s => s.seasonNumber === sNum) : 0);
    if (finalSeasonIdx !== -1) {
      setPlayerActiveSeasonIdx(finalSeasonIdx);
    }
    const episodeWithSeason: Episode = {
      ...ep,
      seasonNumber: sNum
    };
    setCurrentEpisode(episodeWithSeason);

    // Stop and destroy previous HLS stream immediately
    safePause();
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }

    // Reset playback metrics for the new episode
    setCurrentTime(0);
    setDuration(0);
    setBufferedPercent(0);
    setIsBuffering(true);
    setVideoError(null);
    setResolvedStreamUrl(null);
    setProxyStreamUrl(null);
    setHasTriedProxy(false);
    setRequiresUserTapToPlay(false);

    // Select top priority server for the new episode (Vidzy VF)
    const newEpServers = sortActiveServers(episodeWithSeason.servers || media.servers || []);
    if (newEpServers.length > 0) {
      setSelectedServer({ ...newEpServers[0] });
    }
    setStreamRevision(r => r + 1);
  };

  // Synchronize if parent passes a new initialEpisode
  useEffect(() => {
    if (initialEpisode) {
      const sNum = initialEpisode.seasonNumber || (media.seasons?.[0]?.seasonNumber || 1);
      const sIdx = media.seasons ? media.seasons.findIndex(s => s.seasonNumber === sNum) : -1;
      switchEpisodeAndSeason(initialEpisode, sIdx !== -1 ? sIdx : undefined);
    }
  }, [
    initialEpisode?.id,
    initialEpisode?.episodeNumber,
    initialEpisode?.seasonNumber,
    initialEpisode?.servers?.[0]?.embedUrl,
    initialEpisode?.servers?.[0]?.id,
    initialEpisode?.title
  ]);

  // Stream Extraction: When selectedServer or episode/season changes, resolve direct stream (.m3u8 / .mp4)
  useEffect(() => {
    let isCancelled = false;
    setVideoError(null);
    setHasTriedProxy(false);

    const directCandidate = selectedServer.directUrl || (isDirectPlayableMedia(selectedServer.embedUrl) ? selectedServer.embedUrl : undefined);

    if (directCandidate && isDirectPlayableMedia(directCandidate)) {
      setResolvedStreamUrl(directCandidate);
      setProxyStreamUrl(`/api/proxy-stream?url=${encodeURIComponent(directCandidate)}`);
      setPlayerMode('native');
      setIsResolvingStream(false);
      return;
    }

    // Zero latency instant cache hit
    if (streamUrlCache.has(selectedServer.embedUrl)) {
      const cached = streamUrlCache.get(selectedServer.embedUrl)!;
      setResolvedStreamUrl(cached.streamUrl);
      setProxyStreamUrl(cached.proxyUrl || null);
      setPlayerMode('native');
      setIsResolvingStream(false);
      return;
    }

    if (selectedServer.embedUrl) {
      setIsResolvingStream(true);
      fetch(`/api/stream-url?url=${encodeURIComponent(selectedServer.embedUrl)}`)
        .then(res => res.json())
        .then(data => {
          if (isCancelled) return;
          setIsResolvingStream(false);
          if (data.success && data.streamUrl) {
            streamUrlCache.set(selectedServer.embedUrl, { streamUrl: data.streamUrl, proxyUrl: data.proxyUrl });
            setResolvedStreamUrl(data.streamUrl);
            setProxyStreamUrl(data.proxyUrl || null);
            setPlayerMode('native');
          } else {
            // 100% Native Player: Always play via native player, zero embed iframes
            const proxy = `/api/proxy-stream?url=${encodeURIComponent(selectedServer.embedUrl)}`;
            setResolvedStreamUrl(proxy);
            setProxyStreamUrl(proxy);
            setPlayerMode('native');
          }
        })
        .catch(() => {
          if (isCancelled) return;
          setIsResolvingStream(false);
          const proxy = `/api/proxy-stream?url=${encodeURIComponent(selectedServer.embedUrl)}`;
          setResolvedStreamUrl(proxy);
          setProxyStreamUrl(proxy);
          setPlayerMode('native');
        });
    }

    return () => {
      isCancelled = true;
    };
  }, [selectedServer.id, selectedServer.embedUrl, currentEpisode?.id, currentEpisode?.seasonNumber, currentEpisode?.episodeNumber, streamRevision]);

  // Native HLS / Video Attachment (with Mobile WebKit & Safari compatibility)
  useEffect(() => {
    if (!videoRef.current || !resolvedStreamUrl || playerMode !== 'native') return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const videoEl = videoRef.current;
    const shouldRunPreRoll = adConfig.enabled && adConfig.preRoll?.enabled && !hasAdPlayedForSession;

    // Attach stream to video
    const attachSource = (sourceUrl: string) => {
      if (sourceUrl.includes('.m3u8')) {
        if (Hls.isSupported()) {
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: true,
            backBufferLength: 60,
            maxBufferLength: 30,
            maxMaxBufferLength: 60,
            maxBufferSize: 60 * 1000 * 1000,
            startLevel: -1,
            autoStartLoad: true,
            progressive: true,
          });
          hls.loadSource(sourceUrl);
          hls.attachMedia(videoEl);

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (shouldRunPreRoll) {
              triggerPreRollAd();
            } else {
              safePlay();
            }
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) {
              switch (data.type) {
                case Hls.ErrorTypes.NETWORK_ERROR:
                  if (proxyStreamUrl && !hasTriedProxy && sourceUrl !== proxyStreamUrl) {
                    console.warn('[HLS] Retrying with Proxy Stream for mobile/CORS compatibility');
                    setHasTriedProxy(true);
                    hls.destroy();
                    attachSource(proxyStreamUrl);
                  } else {
                    hls.startLoad();
                  }
                  break;
                case Hls.ErrorTypes.MEDIA_ERROR:
                  hls.recoverMediaError();
                  break;
                default:
                  hls.destroy();
                  // Fallback automatique silencieux vers le lecteur embed sans écran d'erreur
                  setPlayerMode('embed');
                  setVideoError(null);
                  break;
              }
            }
          });

          hlsRef.current = hls;
        } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
          // Native Apple Safari HLS (iOS iPhone, iPad, Mac Safari)
          videoEl.src = sourceUrl;
          videoEl.load();

          const handleLoadedMetadata = () => {
            if (shouldRunPreRoll) {
              triggerPreRollAd();
            } else {
              safePlay();
            }
          };

          const handleCanPlay = () => {
            setIsBuffering(false);
          };

          const handleError = (e: any) => {
            console.warn('[iOS HLS Error]', e);
            if (proxyStreamUrl && !hasTriedProxy && sourceUrl !== proxyStreamUrl) {
              setHasTriedProxy(true);
              attachSource(proxyStreamUrl);
            } else {
              setPlayerMode('embed');
              setVideoError(null);
            }
          };

          videoEl.addEventListener('loadedmetadata', handleLoadedMetadata, { once: true });
          videoEl.addEventListener('canplay', handleCanPlay, { once: true });
          videoEl.addEventListener('error', handleError, { once: true });
        }
      } else {
        // Direct MP4 / WebM video
        videoEl.src = sourceUrl;
        videoEl.load();
        const handleLoaded = () => {
          if (shouldRunPreRoll) {
            triggerPreRollAd();
          } else {
            safePlay();
          }
        };
        const handleDirectError = (err: any) => {
          console.warn('[Direct MP4 Error]', err);
          if (proxyStreamUrl && !hasTriedProxy && sourceUrl !== proxyStreamUrl) {
            setHasTriedProxy(true);
            attachSource(proxyStreamUrl);
          } else {
            setPlayerMode('embed');
          }
        };
        videoEl.addEventListener('loadedmetadata', handleLoaded, { once: true });
        videoEl.addEventListener('error', handleDirectError, { once: true });
      }
    };

    attachSource(resolvedStreamUrl);

    return () => {
      safePause();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [resolvedStreamUrl, playerMode, hasAdPlayedForSession]);

  // Trigger Pre-Roll Ad
  const triggerPreRollAd = () => {
    setIsShowingPreRoll(true);
    setCanSkipAd(false);
    const durationSec = adConfig.preRoll?.durationSeconds || 15;
    setAdTimeRemaining(durationSec);
    safePause();
  };

  // Pre-roll countdown timer
  useEffect(() => {
    if (!isShowingPreRoll) return;

    const skipDelay = adConfig.preRoll?.skipDelaySeconds || 5;

    const interval = setInterval(() => {
      setAdTimeRemaining(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          finishPreRollAd();
          return 0;
        }

        const elapsed = (adConfig.preRoll?.durationSeconds || 15) - (prev - 1);
        if (elapsed >= skipDelay) {
          setCanSkipAd(true);
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isShowingPreRoll, adConfig.preRoll]);

  const finishPreRollAd = () => {
    setIsShowingPreRoll(false);
    setHasAdPlayedForSession(true);
    safePlay();
  };

  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying && !isShowingPreRoll) {
        setShowControls(false);
        setShowServerMenu(false);
        setShowSettingsMenu(false);
      }
    }, 3800);
  }, [isPlaying, isShowingPreRoll]);

  const handleClose = () => {
    safePause();
    onClose?.();
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          togglePlay();
          break;
        case 'KeyF':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'KeyM':
          e.preventDefault();
          toggleMute();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          skip(-10);
          break;
        case 'ArrowRight':
          e.preventDefault();
          skip(10);
          break;
        case 'ArrowUp':
          e.preventDefault();
          changeVolume(0.1);
          break;
        case 'ArrowDown':
          e.preventDefault();
          changeVolume(-0.1);
          break;
        case 'KeyN':
          e.preventDefault();
          if (nextEpisodeData || onNextEpisode) handleNextEpisode();
          break;
        case 'Escape':
          if (!isFullscreen) handleClose();
          break;
      }
      resetControlsTimeout();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, isMuted, volume, isFullscreen, isShowingPreRoll, nextEpisodeData, onNextEpisode, resetControlsTimeout]);

  // Video element updates
  const onTimeUpdate = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);
    if (videoRef.current.buffered.length > 0) {
      const bufferedEnd = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
      setBufferedPercent((bufferedEnd / (videoRef.current.duration || 1)) * 100);
    }
  };

  const onLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
    videoRef.current.volume = volume;
  };

  const togglePlay = () => {
    if (isShowingPreRoll) return;
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      safePlay();
    } else {
      safePause();
    }
    resetControlsTimeout();
  };

  const skip = (seconds: number) => {
    if (isShowingPreRoll || !videoRef.current) return;
    const newTime = Math.max(0, Math.min(videoRef.current.currentTime + seconds, duration));
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    resetControlsTimeout();
  };

  const skipIntro = () => {
    if (!videoRef.current) return;
    const newTime = Math.min(videoRef.current.currentTime + 85, duration);
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    setShowSkipIntro(false);
    resetControlsTimeout();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
    resetControlsTimeout();
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    videoRef.current.muted = nextMuted;
    if (nextMuted) {
      videoRef.current.volume = 0;
    } else {
      videoRef.current.volume = volume > 0 ? volume : 0.8;
    }
    setShowUnmuteHint(false);
    resetControlsTimeout();
  };

  const changeVolume = (delta: number) => {
    const newVol = Math.max(0, Math.min(1, volume + delta));
    setVolume(newVol);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      videoRef.current.muted = newVol === 0;
    }
    setIsMuted(newVol === 0);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      videoRef.current.muted = newVol === 0;
    }
    setIsMuted(newVol === 0);
  };

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSettingsMenu(false);
    resetControlsTimeout();
  };

  // Mobile and Desktop Fullscreen Toggle
  const toggleFullscreen = () => {
    const container = playerContainerRef.current;
    const video = videoRef.current;

    // Check if on iOS Safari / iPhone where video element fullscreen is the standard native path
    if (video && (video as any).webkitEnterFullscreen && !document.fullscreenElement) {
      try {
        (video as any).webkitEnterFullscreen();
        setIsFullscreen(true);
        return;
      } catch (e) {
        // Fallback to container requestFullscreen
      }
    }

    if (!document.fullscreenElement) {
      if (container?.requestFullscreen) {
        container.requestFullscreen().then(() => {
          setIsFullscreen(true);
          try {
            // Suggest landscape orientation on mobile if supported
            (window.screen.orientation as any)?.lock?.('landscape').catch(() => {});
          } catch (_) {}
        }).catch(() => {});
      } else if ((container as any)?.webkitRequestFullscreen) {
        (container as any).webkitRequestFullscreen();
        setIsFullscreen(true);
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  const togglePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (videoRef.current && document.pictureInPictureEnabled) {
        await videoRef.current.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('Picture in picture error', e);
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Smart Double Tap & Single Tap Handler for Mobile
  const handleTouchViewport = (e: React.TouchEvent<HTMLDivElement>) => {
    const now = Date.now();
    const touch = e.changedTouches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    const touchX = touch.clientX - rect.left;
    const width = rect.width;

    const timeDiff = now - lastTapRef.current.time;

    if (timeDiff < 320 && Math.abs(touchX - lastTapRef.current.x) < 80) {
      // Double tap detected!
      if (doubleTapTimerRef.current) clearTimeout(doubleTapTimerRef.current);

      if (touchX < width * 0.42) {
        // Double tap LEFT: Rewind 10s
        skip(-10);
        setDoubleTapFeedback('left');
        setTimeout(() => setDoubleTapFeedback(null), 650);
      } else if (touchX > width * 0.58) {
        // Double tap RIGHT: Fast Forward 10s
        skip(10);
        setDoubleTapFeedback('right');
        setTimeout(() => setDoubleTapFeedback(null), 650);
      } else {
        // Double tap CENTER: Toggle Play/Pause
        togglePlay();
      }
      lastTapRef.current = { time: 0, x: 0 };
    } else {
      // First tap: Wait briefly to see if second tap follows, otherwise toggle controls
      lastTapRef.current = { time: now, x: touchX };
      doubleTapTimerRef.current = setTimeout(() => {
        setShowControls(prev => !prev);
        if (!showControls) {
          resetControlsTimeout();
        }
      }, 260);
    }
  };

  const isNativeCustomPlayer = playerMode === 'native' && !!resolvedStreamUrl && !videoError;
  const currentServerIndex = activeServers.findIndex(s => s.id === selectedServer.id);
  const displayServerNumber = currentServerIndex >= 0 ? currentServerIndex + 1 : 1;

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement || !!(document as any).webkitFullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  return (
    <div
      ref={playerContainerRef}
      onMouseMove={resetControlsTimeout}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-screen bg-black'
          : isEmbedded
          ? 'relative w-full h-full bg-black rounded-xl sm:rounded-2xl overflow-hidden'
          : 'fixed inset-0 z-50 bg-black'
      } flex flex-col justify-center items-center select-none overflow-hidden touch-manipulation`}
    >
      {/* Cinema Ambient Lighting */}
      <div
        className="absolute inset-0 opacity-30 sm:opacity-40 blur-3xl pointer-events-none transition-all duration-1000 scale-95"
        style={{
          backgroundImage: `radial-gradient(circle at center, rgba(229, 9, 20, 0.45) 0%, rgba(15, 20, 35, 0.85) 70%, transparent 100%)`
        }}
      />

      {/* Main Video Viewport */}
      <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${
        !isEmbedded || isFullscreen ? 'max-w-none w-full h-full' : (isTheaterMode ? 'max-w-none' : 'max-w-7xl max-h-[100vh]')
      }`}>

        {/* Loading Spinner */}
        {isResolvingStream && (
          <div className="absolute inset-0 z-30 bg-black/90 flex flex-col items-center justify-center space-y-3 p-4">
            <Loader2 className="w-10 h-10 text-red-600 animate-spin" />
            <p className="text-zinc-300 font-semibold text-xs tracking-wider uppercase text-center">
              Optimisation du flux HD pour mobile...
            </p>
          </div>
        )}

        {/* CASE 1: LECTEUR NATIF HTML5 */}
        {isNativeCustomPlayer ? (
          <div
            className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden"
            onTouchEnd={handleTouchViewport}
          >
            {/* HTML5 Video Element with Full Mobile Attributes */}
            <video
              ref={videoRef}
              preload="auto"
              autoPlay
              playsInline
              // @ts-ignore
              webkit-playsinline="true"
              // @ts-ignore
              x5-playsinline="true"
              // @ts-ignore
              x5-video-player-type="h5"
              // @ts-ignore
              x5-video-player-fullscreen="true"
              onWaiting={() => setIsBuffering(true)}
              onPlaying={() => {
                setIsBuffering(false);
                setIsPlaying(true);
                setRequiresUserTapToPlay(false);
              }}
              onCanPlay={() => setIsBuffering(false)}
              onPause={() => setIsPlaying(false)}
              onPlay={() => setIsPlaying(true)}
              onTimeUpdate={onTimeUpdate}
              onLoadedMetadata={onLoadedMetadata}
              onEnded={() => {
                if (nextEpisodeData) {
                  handleNextEpisode();
                }
              }}
              onError={(e) => {
                console.warn('Direct stream error:', e);
                if (proxyStreamUrl && !hasTriedProxy) {
                  setHasTriedProxy(true);
                  setResolvedStreamUrl(proxyStreamUrl);
                } else {
                  // Basculement transparent vers le lecteur embed sans écran d'erreur "Lecture indisponible"
                  setPlayerMode('embed');
                  setVideoError(null);
                }
              }}
              onClick={() => {
                // Desktop click toggles play/pause or controls
                if (window.innerWidth < 640) {
                  setShowControls(prev => !prev);
                  resetControlsTimeout();
                } else {
                  togglePlay();
                }
              }}
              className="w-full h-full object-contain cursor-pointer"
            />

            {/* Double Tap Ripple Indicators (Mobile Gestures) */}
            {doubleTapFeedback === 'left' && (
              <div className="absolute left-6 sm:left-12 inset-y-0 flex items-center pointer-events-none z-30 animate-in fade-in zoom-in-75 duration-200">
                <div className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-full bg-black/75 backdrop-blur-md border border-white/20 text-white shadow-2xl">
                  <RotateCcw className="w-7 h-7 text-red-500 animate-spin" />
                  <span className="text-xs font-bold font-mono">-10s</span>
                </div>
              </div>
            )}
            {doubleTapFeedback === 'right' && (
              <div className="absolute right-6 sm:right-12 inset-y-0 flex items-center pointer-events-none z-30 animate-in fade-in zoom-in-75 duration-200">
                <div className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-full bg-black/75 backdrop-blur-md border border-white/20 text-white shadow-2xl">
                  <RotateCw className="w-7 h-7 text-red-500 animate-spin" />
                  <span className="text-xs font-bold font-mono">+10s</span>
                </div>
              </div>
            )}

            {/* Center Loading / Buffering Spinner */}
            {isBuffering && !isShowingPreRoll && (
              <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
                <div className="flex flex-col items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-black/85 backdrop-blur-md border border-white/10 shadow-2xl">
                  <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 text-red-600 animate-spin" />
                  <span className="text-white text-[11px] sm:text-xs font-semibold tracking-wider uppercase">Chargement...</span>
                </div>
              </div>
            )}

            {/* Mobile Hero "Appuyer pour lire" Card if Autoplay was restricted by browser */}
            {requiresUserTapToPlay && !isPlaying && !isBuffering && (
              <div className="absolute inset-0 z-35 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm pointer-events-auto">
                <button
                  type="button"
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.muted = false;
                      setIsMuted(false);
                      safePlay();
                    }
                  }}
                  className="flex flex-col items-center gap-3 px-6 py-5 rounded-2xl bg-gradient-to-b from-zinc-900/95 to-black/95 border border-red-500/40 text-white shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer group"
                >
                  <div className="w-16 h-16 rounded-full bg-red-600 flex items-center justify-center shadow-lg shadow-red-600/40 group-hover:scale-110 transition-transform">
                    <Play className="w-8 h-8 fill-current ml-1" />
                  </div>
                  <div className="text-center">
                    <div className="font-bold text-sm text-white">Appuyez pour lancer la vidéo</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Son haute fidélité & qualité HD</div>
                  </div>
                </button>
              </div>
            )}

            {/* CENTER CONTROLS (Netflix / Disney+ Mobile Touch Style) */}
            {showControls && !isBuffering && !isShowingPreRoll && !requiresUserTapToPlay && (
              <div className="absolute inset-0 z-30 flex items-center justify-center gap-4 sm:gap-10 pointer-events-none">
                {/* Rewind 10s */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    skip(-10);
                  }}
                  className="pointer-events-auto w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-black/60 hover:bg-black/85 active:scale-90 text-white flex items-center justify-center backdrop-blur-md border border-white/20 shadow-xl transition-all cursor-pointer"
                  title="Reculer de 10s"
                >
                  <RotateCcw className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>

                {/* Main Play / Pause Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlay();
                  }}
                  className="pointer-events-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-600/95 hover:bg-red-600 active:scale-95 text-white flex items-center justify-center shadow-2xl transition-all cursor-pointer border-2 border-white/30 backdrop-blur-sm group"
                  title={isPlaying ? 'Pause' : 'Lecture'}
                >
                  {isPlaying ? (
                    <Pause className="w-8 h-8 sm:w-10 sm:h-10 fill-current" />
                  ) : (
                    <Play className="w-8 h-8 sm:w-10 sm:h-10 fill-current ml-1" />
                  )}
                </button>

                {/* Forward 10s */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    skip(10);
                  }}
                  className="pointer-events-auto w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-black/60 hover:bg-black/85 active:scale-90 text-white flex items-center justify-center backdrop-blur-md border border-white/20 shadow-xl transition-all cursor-pointer"
                  title="Avancer de 10s"
                >
                  <RotateCw className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              </div>
            )}

            {/* Unmute notification banner if autoplay was forced muted */}
            {showUnmuteHint && isMuted && isPlaying && (
              <button
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.muted = false;
                    videoRef.current.volume = volume > 0 ? volume : 0.8;
                  }
                  setIsMuted(false);
                  setShowUnmuteHint(false);
                }}
                className="absolute top-16 sm:top-20 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-red-600/95 hover:bg-red-500 text-white text-[11px] sm:text-xs font-semibold shadow-2xl flex items-center gap-2 cursor-pointer transition-all hover:scale-105 animate-bounce max-w-[90%]"
              >
                <VolumeX className="w-4 h-4 shrink-0" />
                <span className="truncate">Son désactivé • Appuyez ici pour l'activer</span>
              </button>
            )}

            {/* PRE-ROLL ADVERTISEMENT OVERLAY */}
            {isShowingPreRoll && adConfig.enabled && adConfig.preRoll?.enabled && (
              <div className="absolute inset-0 z-40 bg-black flex flex-col items-center justify-center">
                {adConfig.preRoll.videoUrl && (
                  <video
                    ref={adVideoRef}
                    src={adConfig.preRoll.videoUrl}
                    autoPlay
                    playsInline
                    // @ts-ignore
                    webkit-playsinline="true"
                    className="w-full h-full object-contain"
                    onEnded={finishPreRollAd}
                  />
                )}

                {/* Ad Top Bar */}
                <div className="absolute top-3 inset-x-4 sm:inset-x-6 flex items-center justify-between pointer-events-auto">
                  <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/90 border border-white/10 text-zinc-300 text-[11px] backdrop-blur-md shadow-lg">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="font-semibold">Annonce</span>
                  </div>

                  <div className="text-[11px] text-zinc-300 bg-black/80 px-3 py-1 rounded-full border border-white/10 backdrop-blur-md">
                    Programme dans : <span className="text-white font-mono font-bold">{adTimeRemaining}s</span>
                  </div>
                </div>

                {/* Ad Bottom Actions */}
                <div className="absolute bottom-6 right-4 sm:right-8 flex items-center gap-2.5 z-50 pointer-events-auto">
                  {adConfig.preRoll.targetUrl && (
                    <a
                      href={adConfig.preRoll.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 text-white font-semibold text-xs border border-white/20 backdrop-blur-md shadow-xl flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="hidden sm:inline">{adConfig.preRoll.title || 'En savoir plus'}</span>
                    </a>
                  )}

                  {canSkipAd ? (
                    <button
                      onClick={finishPreRollAd}
                      className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-2xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Passer</span>
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <div className="px-3 py-2 rounded-lg bg-black/80 text-zinc-400 font-medium text-xs border border-white/10 backdrop-blur-md">
                      Passer dans {Math.max(0, (adConfig.preRoll.skipDelaySeconds || 5) - ((adConfig.preRoll.durationSeconds || 15) - adTimeRemaining))}s
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PAUSE AD BANNER */}
            {!isPlaying && !isShowingPreRoll && currentTime > 3 && adConfig.enabled && adConfig.pauseBanner?.enabled && (
              <div className="absolute top-16 right-4 sm:right-8 z-30 max-w-[280px] sm:max-w-xs bg-zinc-950/95 border border-zinc-700/80 rounded-2xl p-3 sm:p-4 shadow-2xl backdrop-blur-md animate-in fade-in duration-300">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                    Sponsorisé
                  </span>
                  <span className="text-[10px] text-zinc-500">Pause</span>
                </div>
                {adConfig.pauseBanner.imageUrl && (
                  <img
                    src={adConfig.pauseBanner.imageUrl}
                    alt="Sponsor"
                    className="w-full h-24 sm:h-28 object-cover rounded-xl mb-2 border border-white/10"
                  />
                )}
                <h4 className="text-white font-semibold text-xs leading-tight mb-1 truncate">
                  {adConfig.pauseBanner.title}
                </h4>
                {adConfig.pauseBanner.subtitle && (
                  <p className="text-[10px] sm:text-[11px] text-zinc-400 leading-snug mb-2.5 line-clamp-2">
                    {adConfig.pauseBanner.subtitle}
                  </p>
                )}
                <a
                  href={adConfig.pauseBanner.targetUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full block py-1.5 sm:py-2 text-center rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs transition-colors"
                >
                  {adConfig.pauseBanner.ctaText || "En savoir plus"}
                </a>
              </div>
            )}

            {/* BOTTOM OVERLAY AD */}
            {isPlaying && !isShowingPreRoll && showBottomAdBanner && adConfig.enabled && adConfig.bottomOverlay?.enabled && currentTime > 8 && (
              <div className="absolute bottom-20 sm:bottom-24 left-4 sm:left-8 z-30 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/85 border border-white/10 text-xs backdrop-blur-md shadow-2xl max-w-[90%]">
                <Megaphone className="w-3.5 h-3.5 text-red-500 shrink-0" />
                <span className="text-zinc-200 text-[10px] sm:text-[11px] truncate">{adConfig.bottomOverlay.text}</span>
                <button
                  onClick={() => setShowBottomAdBanner(false)}
                  className="text-zinc-500 hover:text-white p-0.5 ml-1 shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Video error fallback */}
            {videoError && (
              <div className="absolute inset-0 bg-black/95 flex flex-col items-center justify-center p-6 text-center z-30">
                <AlertTriangle className="w-10 h-10 sm:w-12 sm:h-12 text-amber-500 mb-3" />
                <h3 className="text-white font-bold text-base sm:text-lg mb-1.5">Chargement du flux alternatif...</h3>
                <p className="text-zinc-400 text-xs sm:text-sm max-w-md mb-5">Bascule automatique vers le lecteur sécurisé.</p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={() => {
                      setPlayerMode('embed');
                      setVideoError(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs sm:text-sm transition-all flex items-center gap-2 cursor-pointer shadow-lg"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Continuer la lecture
                  </button>
                  {onClose && (
                    <button
                      onClick={handleClose}
                      className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs sm:text-sm transition-all cursor-pointer"
                    >
                      Fermer
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* FLOATING ACTION PILLS (Passer l'intro & Épisode suivant) */}
            <div
              className={`absolute right-3 sm:right-6 bottom-20 sm:bottom-28 z-40 flex flex-col items-end gap-2 transition-all duration-300 ${
                showControls ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-2 pointer-events-none'
              }`}
            >
              {/* Skip Intro button */}
              {showSkipIntro && currentTime < 120 && !isShowingPreRoll && (
                <button
                  onClick={skipIntro}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-black/75 hover:bg-black/90 text-white font-medium text-[11px] sm:text-xs border border-white/20 backdrop-blur-md shadow-2xl flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                >
                  <FastForward className="w-3.5 h-3.5 text-red-500" />
                  <span>Passer l'intro (+85s)</span>
                </button>
              )}

              {/* Next Episode button (if series) */}
              {currentEpisode && (nextEpisodeData || onNextEpisode) && (
                <button
                  onClick={handleNextEpisode}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 text-white font-semibold text-[11px] sm:text-xs border border-white/20 backdrop-blur-md shadow-2xl flex items-center gap-2 transition-all cursor-pointer active:scale-95 group"
                >
                  <Tv className="w-3.5 h-3.5 text-sky-400 group-hover:scale-110 transition-transform" />
                  <span>Épisode suivant</span>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-300 group-hover:translate-x-0.5 transition-transform" />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* 100% NATIVE PLAYER: AUCUN IFRAME AUTORISÉ */
          <div className="relative w-full h-full flex flex-col items-center justify-center bg-black">
            <video
              ref={videoRef}
              className="w-full h-full object-contain cursor-pointer"
              playsInline
              controls={false}
              autoPlay
            />
          </div>
        )}

        {/* TOP FLOATING BAR */}
        <div
          className={`absolute top-0 inset-x-0 p-3 sm:p-5 bg-gradient-to-b from-black/95 via-black/60 to-transparent flex items-center justify-between z-45 transition-opacity duration-300 ${
            showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Title and episode info */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            {(!isEmbedded || isFullscreen) && onClose && (
              <button
                onClick={handleClose}
                className="p-1.5 sm:p-2 rounded-full bg-black/60 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                title="Fermer le lecteur"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-white font-bold text-sm sm:text-base truncate">
                {media.title}
              </h2>
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-zinc-400 truncate">
                <span>{media.year}</span>
                <span>•</span>
                <span className="text-red-400 font-semibold">{selectedServer.language || 'VF'}</span>
                {currentEpisode && (
                  <>
                    <span>•</span>
                    <span className="text-sky-400 font-medium truncate">
                      {currentEpisode.seasonNumber ? `S${currentEpisode.seasonNumber} ` : ''}Ep. {currentEpisode.episodeNumber}
                    </span>
                  </>
                )}
                {/* Active Player Mode Badge */}
                <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-zinc-300">
                  ⚡ 4K Ultra HD
                </span>
              </div>
            </div>
          </div>

          {/* Right Top Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* In-Player Season & Episode Selector */}
            {media.seasons && media.seasons.length > 0 && (
              <button
                onClick={() => setShowSeasonEpisodesModal(true)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-zinc-900/90 hover:bg-orange-600 text-white text-xs font-semibold shadow-lg border border-white/10 transition-all cursor-pointer"
                title="Changer de Saison ou d'Épisode"
              >
                <Tv className="w-3.5 h-3.5 text-orange-400" />
                <span className="hidden sm:inline">Saison {media.seasons[playerActiveSeasonIdx]?.seasonNumber || currentEpisode?.seasonNumber || 1}</span>
                <span className="sm:hidden">S{media.seasons[playerActiveSeasonIdx]?.seasonNumber || currentEpisode?.seasonNumber || 1}</span>
              </button>
            )}

            {/* Multi-Server Selector Trigger */}
            {activeServers.length > 1 && (
              <button
                onClick={() => setShowServerMenu(true)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 text-white text-xs font-semibold shadow-lg border border-white/10 transition-all cursor-pointer"
                title="Changer de serveur"
              >
                <Server className="w-3.5 h-3.5 text-red-500" />
                <span className="hidden sm:inline">Lecteur {displayServerNumber}</span>
                <span className="sm:hidden">L{displayServerNumber}</span>
              </button>
            )}

            {/* Help / Shortcuts modal toggle */}
            <button
              onClick={() => setShowHelpModal(true)}
              className="p-1.5 sm:p-2 rounded-full bg-black/60 hover:bg-white/20 text-zinc-300 hover:text-white transition-colors cursor-pointer hidden sm:block"
              title="Raccourcis clavier"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CUSTOM BOTTOM CONTROL BAR (Optimized for Mobile & Desktop) */}
        {isNativeCustomPlayer && (
          <div
            className={`absolute bottom-0 inset-x-0 p-3 sm:p-5 bg-gradient-to-t from-black/95 via-black/75 to-transparent flex flex-col gap-2 z-45 transition-opacity duration-300 ${
              showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Scrubber / Progress Bar & Time */}
            <div className="relative w-full flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] sm:text-xs text-zinc-300 font-mono px-0.5">
                <span>{formatTime(currentTime)}</span>
                <span className="text-zinc-400">{formatTime(duration)}</span>
              </div>

              <div className="relative group/scrubber w-full flex items-center h-4 cursor-pointer">
                {/* Buffer Bar */}
                <div
                  className="absolute h-1.5 bg-white/20 rounded-full pointer-events-none left-0"
                  style={{ width: `${bufferedPercent}%` }}
                />

                {/* Played Progress Bar */}
                <div
                  className="absolute h-1.5 bg-red-600 rounded-full pointer-events-none left-0"
                  style={{ width: `${(currentTime / (duration || 1)) * 100}%` }}
                />

                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-1.5 appearance-none bg-white/10 rounded-full cursor-pointer accent-red-600 focus:outline-none z-10"
                />
              </div>
            </div>

            {/* Controls Row */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {/* Left group: Play/Pause, Rewind, Forward, Volume (desktop), Time */}
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  onClick={togglePlay}
                  className="p-2 sm:p-2.5 rounded-full bg-white hover:bg-zinc-200 text-black shadow-lg cursor-pointer hover:scale-105 active:scale-90 transition-all shrink-0"
                  title={isPlaying ? 'Pause' : 'Lecture'}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" /> : <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current ml-0.5" />}
                </button>

                {/* Desktop-only skip buttons */}
                <button
                  onClick={() => skip(-10)}
                  className="p-1.5 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors hidden sm:block"
                  title="Reculer de 10s"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  onClick={() => skip(10)}
                  className="p-1.5 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors hidden sm:block"
                  title="Avancer de 10s"
                >
                  <RotateCw className="w-4 h-4" />
                </button>

                {/* Next episode button */}
                {currentEpisode && (nextEpisodeData || onNextEpisode) && (
                  <button
                    onClick={handleNextEpisode}
                    className="p-1.5 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
                    title={nextEpisodeData ? `Épisode ${nextEpisodeData.episodeNumber}` : "Épisode suivant"}
                  >
                    <SkipForward className="w-4 h-4 text-sky-400" />
                  </button>
                )}

                {/* Volume Slider (Hidden on small mobile screens to save space) */}
                <div className="hidden sm:flex items-center gap-2 group/volume">
                  <button
                    onClick={toggleMute}
                    className="text-zinc-300 hover:text-white transition-colors"
                    title={isMuted ? 'Activer le son' : 'Muet'}
                  >
                    {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-16 sm:w-20 h-1 appearance-none bg-white/20 rounded-full cursor-pointer accent-white focus:outline-none"
                  />
                </div>

                {/* Language pill */}
                <div className="flex items-center bg-black/60 border border-white/20 rounded-lg p-0.5 text-[10px] sm:text-[11px] font-bold">
                  <button
                    onClick={() => setSelectedAudio('VF')}
                    className={`px-1.5 sm:px-2 py-0.5 rounded ${
                      selectedAudio === 'VF' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    VF
                  </button>
                  <button
                    onClick={() => setSelectedAudio('VOSTFR')}
                    className={`px-1.5 sm:px-2 py-0.5 rounded ${
                      selectedAudio === 'VOSTFR' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    VOST
                  </button>
                </div>
              </div>

              {/* Right group: Settings, PiP, Theater, Fullscreen */}
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                {/* Settings menu (Speed & Quality) */}
                <div className="relative">
                  <button
                    onClick={() => setShowSettingsMenu(!showSettingsMenu)}
                    className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
                    title="Paramètres de lecture"
                  >
                    <Settings className="w-4 h-4" />
                  </button>

                  {showSettingsMenu && (
                    <div className="absolute right-0 bottom-12 w-48 sm:w-52 bg-[#141622] border border-zinc-700 rounded-xl shadow-2xl p-3 z-50 text-xs space-y-3">
                      <div>
                        <div className="text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                          Vitesse de lecture
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {[0.75, 1, 1.25, 1.5, 2].map((s) => (
                            <button
                              key={s}
                              onClick={() => changeSpeed(s)}
                              className={`py-1 rounded text-center font-medium ${
                                playbackSpeed === s ? 'bg-red-600 text-white' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              {s}x
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                          Qualité vidéo
                        </div>
                        <div className="space-y-1">
                          {['1080p FHD', '720p HD', 'Auto'].map((q) => (
                            <button
                              key={q}
                              onClick={() => {
                                setSelectedQuality(q);
                                setShowSettingsMenu(false);
                              }}
                              className={`w-full flex items-center justify-between px-2 py-1 rounded text-left ${
                                selectedQuality === q ? 'bg-red-600/20 text-red-300' : 'text-zinc-300 hover:bg-white/5'
                              }`}
                            >
                              <span>{q}</span>
                              {selectedQuality === q && <Check className="w-3.5 h-3.5" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Picture in Picture (Desktop) */}
                <button
                  onClick={togglePiP}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors hidden sm:block"
                  title="Image dans l'image (PiP)"
                >
                  <PictureInPicture className="w-4 h-4" />
                </button>

                {/* Theater Mode (Desktop) */}
                <button
                  onClick={() => setIsTheaterMode(!isTheaterMode)}
                  className={`p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-colors hidden sm:block ${
                    isTheaterMode ? 'text-red-500' : 'text-zinc-300 hover:text-white'
                  }`}
                  title="Mode Cinéma"
                >
                  <Film className="w-4 h-4" />
                </button>

                {/* Fullscreen Toggle (Mobile & Desktop) */}
                <button
                  onClick={toggleFullscreen}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
                  title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
                >
                  {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MOBILE & DESKTOP SERVER SELECTOR MODAL / BOTTOM SHEET */}
      {showServerMenu && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="w-full sm:max-w-md bg-[#12141f] border border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-2xl p-4 sm:p-5 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-red-500" />
                <h3 className="font-bold text-white text-sm">CHOISIR UN LECTEUR / SERVEUR</h3>
              </div>
              <button
                onClick={() => setShowServerMenu(false)}
                className="p-1 rounded-full text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto flex-1 pr-1">
              {activeServers.map((srv, idx) => {
                const isSelected = selectedServer.id === srv.id;
                const isVidzy = srv.host === 'vidzy' || srv.name?.toLowerCase().includes('vidzy');
                return (
                  <button
                    key={srv.id || idx}
                    onClick={() => {
                      setSelectedServer(srv);
                      setShowServerMenu(false);
                      setStreamRevision(r => r + 1);
                    }}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-red-600/20 border-red-500/50 text-white font-semibold'
                        : 'bg-zinc-900/60 border-white/5 text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${isSelected ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-2">
                          <span>Lecteur {idx + 1} ({srv.language || 'VF'})</span>
                          {isVidzy && (
                            <span className="px-1.5 py-0.5 rounded bg-red-950/80 border border-red-500/40 text-[9px] text-red-400 font-bold uppercase">
                              Recommandé
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-400">{srv.name || srv.host}</div>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-zinc-400">{srv.quality || '1080p'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SAISONS & ÉPISODES IN-PLAYER MODAL / BOTTOM SHEET */}
      {showSeasonEpisodesModal && media.seasons && media.seasons.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden animate-in fade-in duration-200">
          <div className="w-full sm:max-w-2xl bg-[#0e1017] border border-zinc-800 rounded-t-2xl sm:rounded-2xl max-h-[85vh] sm:max-h-[80vh] flex flex-col p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Tv className="w-5 h-5 text-orange-500" />
                <h3 className="font-bebas text-xl text-white tracking-wide">
                  CHOISIR UNE SAISON & ÉPISODE
                </h3>
              </div>
              <button
                onClick={() => setShowSeasonEpisodesModal(false)}
                className="p-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Season Switcher Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3 shrink-0 no-scrollbar">
              {media.seasons.map((s, idx) => (
                <button
                  key={s.seasonNumber}
                  onClick={() => {
                    setPlayerActiveSeasonIdx(idx);
                    const targetSeason = media.seasons?.[idx];
                    if (targetSeason && targetSeason.episodes && targetSeason.episodes.length > 0) {
                      const firstEp = {
                        ...targetSeason.episodes[0],
                        seasonNumber: targetSeason.seasonNumber
                      };
                      switchEpisodeAndSeason(firstEp, idx);
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    playerActiveSeasonIdx === idx
                      ? 'bg-orange-600 text-white shadow-lg shadow-orange-950 scale-105'
                      : 'bg-zinc-800/90 text-zinc-300 hover:text-white hover:bg-zinc-700'
                  }`}
                >
                  Saison {s.seasonNumber} ({s.episodes?.length || 0} ép.)
                </button>
              ))}
            </div>

            {/* Episodes List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {media.seasons[playerActiveSeasonIdx]?.episodes.map((ep) => {
                const isCurrent = currentEpisode?.id === ep.id || (currentEpisode?.episodeNumber === ep.episodeNumber && currentEpisode?.seasonNumber === ep.seasonNumber);
                return (
                  <div
                    key={ep.id}
                    onClick={() => {
                      const currentSeasonNum = media.seasons?.[playerActiveSeasonIdx]?.seasonNumber || 1;
                      const epWithSeason = {
                        ...ep,
                        seasonNumber: currentSeasonNum
                      };
                      switchEpisodeAndSeason(epWithSeason, playerActiveSeasonIdx);
                      setShowSeasonEpisodesModal(false);
                    }}
                    className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isCurrent
                        ? 'bg-orange-950/40 border-orange-500 text-white ring-1 ring-orange-500/50'
                        : 'bg-zinc-900/80 hover:bg-zinc-800 border-white/5 text-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-bold text-sm text-zinc-400 w-6 shrink-0">
                        {ep.episodeNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-white truncate">
                          {ep.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 line-clamp-1">
                          {ep.synopsis || `Épisode ${ep.episodeNumber} de la saison ${media.seasons?.[playerActiveSeasonIdx]?.seasonNumber || 1}`}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-2 sm:gap-3">
                      <span className="text-xs font-mono text-zinc-400 hidden sm:inline">{ep.duration || '45min'}</span>
                      <span className={`px-2 py-1 rounded text-[11px] font-bold ${
                        isCurrent ? 'bg-orange-600 text-white' : 'bg-zinc-800 text-zinc-300'
                      }`}>
                        {isCurrent ? 'En cours' : 'Lire ▶'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* RACCOURCIS CLAVIER MODAL */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12141e] border border-zinc-800 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="font-bebas text-xl text-white tracking-wide">RACCOURCIS CLAVIER & GESTES</h3>
              <button
                onClick={() => setShowHelpModal(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {[
                { key: 'Double tap gauche', label: 'Reculer de 10s (Mobile)' },
                { key: 'Double tap droite', label: 'Avancer de 10s (Mobile)' },
                { key: 'Simple tap', label: 'Afficher / Masquer contrôles' },
                { key: 'Espace', label: 'Lecture / Pause' },
                { key: 'F', label: 'Plein écran' },
                { key: 'M', label: 'Couper / Activer le son' },
                { key: '← / →', label: 'Reculer / Avancer de 10s' },
                { key: 'N', label: 'Épisode suivant' },
                { key: 'Échap', label: 'Quitter le lecteur' },
              ].map((sc) => (
                <div key={sc.key} className="flex items-center justify-between py-1 border-b border-zinc-800/50">
                  <span className="text-zinc-400">{sc.label}</span>
                  <kbd className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 font-mono text-[11px] border border-zinc-700">
                    {sc.key}
                  </kbd>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-xs shadow cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
