import React, { useState, useEffect, useRef, useCallback } from 'react';
import Hls from 'hls.js';
import { Capacitor } from '@capacitor/core';
import { MediaItem, ServerSource, Episode, AdConfig } from '../types';
import { getBaseApiUrl, fetchAdultVideos, getAdultEmbedUrl, resolveAdultThumbUrl } from '../services/api';
import { setNativeOrientation } from '../services/otaUpdate';
import { extractStreamLocally, prefetchAdultStream } from '../services/nativeStreamExtractor';

// Hosts whose stream tokens are bound to the device IP + User-Agent (and whose CDN throttles datacenter IPs):
// they must be resolved AND played from the phone, never through the VPS resolver/proxy.
const isClientOnlyHostUrl = (u?: string): boolean =>
  /lplaygo\.|luluvid\.|lulustream\.|luplaylu\.|tnmr\.org/i.test(String(u || ''));
const isDirectCdnNoProxy = (u?: string): boolean =>
  /xvideos\.com|xvideos-cdn\.com/i.test(String(u || ''));
import {
  registerNativeStreamHeaders,
  clearNativeStreamHeaders,
  playWithNativeExoPlayer,
} from '../services/nativeVideoPlayer';
import {
  Play,
  Pause,
  ArrowLeft,
  RotateCcw,
  RotateCw,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Lock,
  Unlock,
  Sliders,
  Settings,
  Server,
  Sparkles,
  ExternalLink,
  X,
  AlertCircle,
  Gauge,
  Layers,
  ChevronRight,
  ShieldCheck,
  Check
} from 'lucide-react';

interface NativeMovieBoxPlayerProps {
  media: MediaItem;
  episode?: Episode;
  adConfig: AdConfig;
  onBack: () => void;
  onEnded: () => void;
  onNextEpisode?: () => void;
  similarItems?: MediaItem[];
  onSwitchMedia?: (item: MediaItem) => void;
}

export const NativeMovieBoxPlayer: React.FC<NativeMovieBoxPlayerProps> = ({
  media,
  episode,
  adConfig,
  onBack,
  onEnded,
  onNextEpisode,
  similarItems = [],
  onSwitchMedia,
}) => {
  // Video element refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  // Playback Mode: 'native' (direct stream) vs 'embed' (ad-shielded remote source player)
  const [playerMode, setPlayerMode] = useState<'native' | 'embed'>('native');
  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string | null>(null);
  const [embedSourceUrl, setEmbedSourceUrl] = useState<string>('');
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(true);
  const [streamHeaders, setStreamHeaders] = useState<Record<string, string> | undefined>(undefined);
  const [proxyFallbackUrl, setProxyFallbackUrl] = useState<string>('');
  const [directMp4FallbackUrl, setDirectMp4FallbackUrl] = useState<string>('');
  const isAdultVideo = media.category === 'adult' || media.id.startsWith('xv-') || media.id.startsWith('ph-');
  const isXvideosVideo =
    media.id.startsWith('xv-') ||
    /xvideos\.com/i.test(media.directVideoUrl || media.servers?.[0]?.embedUrl || '');
  const isPornhubVideo =
    media.id.startsWith('ph-') ||
    /pornhub\.com/i.test(media.directVideoUrl || media.servers?.[0]?.embedUrl || '');
  const appliedStartOffsetRef = useRef<boolean>(false);
  const [fallbackAdultSimilar, setFallbackAdultSimilar] = useState<MediaItem[]>([]);
  const usedProxyFallbackRef = useRef<boolean>(false);
  const triedNativeExoRef = useRef<boolean>(false);
  const manualLandscapeLockRef = useRef<boolean>(false);

  const adultSimilarList = React.useMemo(() => {
    const provided = (similarItems || []).filter((m) => m && m.id && m.id !== media.id);
    if (provided.length > 0) return provided;
    return fallbackAdultSimilar.filter((m) => m.id !== media.id);
  }, [similarItems, fallbackAdultSimilar, media.id]);

  // Video State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [bufferedTime, setBufferedTime] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<'contain' | 'cover' | 'fill'>('contain');

  // HUD & Controls Visibility
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Screen Lock mode
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(false);

  // Speed and Quality menus
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [showSpeedMenu, setShowSpeedMenu] = useState<boolean>(false);
  const [selectedQuality, setSelectedQuality] = useState<string>('1080p FHD');

  // Server Sources (isolation stricte : un épisode ne doit jamais hériter des serveurs globaux de l'épisode 1)
  const allServers = episode ? (episode.servers || []) : (media.servers || []);
  const [currentServer, setCurrentServer] = useState<ServerSource>(() => {
    return allServers[0] || {
      id: 'default',
      name: 'Serveur 1 [VIDZY VF]',
      host: 'vidzy',
      quality: '1080p FHD',
      embedUrl: episode ? (episode.directVideoUrl || episode.embedUrl || '') : (media.directVideoUrl || ''),
      status: 'online'
    };
  });
  const [showServerMenu, setShowServerMenu] = useState<boolean>(false);

  // Double Tap Seeking Animations
  const [doubleTapFeedback, setDoubleTapFeedback] = useState<{ type: 'rewind' | 'forward'; visible: boolean }>({
    type: 'forward',
    visible: false
  });
  const lastTapRef = useRef<{ time: number; x: number }>({ time: 0, x: 0 });

  // Controlled Multi-Ad System (YouTube style: Pre-Roll, Mid-Rolls segmentées & Pause Banner)
  const [isAdActive, setIsAdActive] = useState<boolean>(() => {
    return Boolean(adConfig.enabled && adConfig.preRoll?.enabled);
  });
  const [currentAdType, setCurrentAdType] = useState<'preroll' | 'midroll'>('preroll');
  const [adCountdown, setAdCountdown] = useState<number>(Math.min(5, Math.max(1, Number(adConfig.preRoll?.skipDelaySeconds || 5))));
  const [canSkipAd, setCanSkipAd] = useState<boolean>(false);
  const [showPauseBanner, setShowPauseBanner] = useState<boolean>(false);
  const [showUpcomingAdWarning, setShowUpcomingAdWarning] = useState<boolean>(false);
  const [consumedMidRolls, setConsumedMidRolls] = useState<Set<number>>(new Set());
  const [watchSeconds, setWatchSeconds] = useState<number>(0);

  // Auto-hide HUD after 3.0 seconds while playing; keep visible while paused or toggled on screen tap
  const resetControlsTimeout = useCallback(() => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    if (!isScreenLocked && isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setShowSpeedMenu(false);
        setShowServerMenu(false);
      }, 3000);
    }
  }, [isScreenLocked, isPlaying]);

  useEffect(() => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (!isPlaying) {
      setShowControls(true);
    } else if (!isScreenLocked) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setShowSpeedMenu(false);
        setShowServerMenu(false);
      }, 3000);
    }
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying, isScreenLocked]);

  // Reset server & playback progress whenever user switches to a different media / similar video
  useEffect(() => {
    const nextServers = episode?.servers || media.servers || [];
    setCurrentServer(
      nextServers[0] || {
        id: `${media.id}-default`,
        name: isAdultVideo ? 'Serveur 1 [18+ HD]' : 'Serveur 1 [VIDZY VF]',
        host: isAdultVideo ? (isXvideosVideo ? 'xvideos' : 'pornhub') : 'vidzy',
        quality: '1080p FHD',
        embedUrl: episode?.directVideoUrl || media.directVideoUrl || '',
        status: 'online',
      }
    );
    setResolvedStreamUrl(null);
    appliedStartOffsetRef.current = false;
    setCurrentTime(0);
    setDuration(0);
    setBufferedTime(0);
    setShowPauseBanner(false);
    setShowServerMenu(false);
    setShowControls(true);
  }, [media.id, episode?.id]);

  // Fetch fallback similar adult videos if player was opened directly without a category list
  useEffect(() => {
    if (!isAdultVideo || (similarItems && similarItems.length > 0)) return;
    let cancelled = false;
    fetchAdultVideos({ category: 'all', page: 1, limit: 16 })
      .then((res) => {
        if (cancelled || !Array.isArray(res?.videos)) return;
        const mapped: MediaItem[] = res.videos.map((v) => {
          const iframeUrl = getAdultEmbedUrl(v);
          const thumb = resolveAdultThumbUrl(v.thumbnail);
          const isPh =
            v.source === 'pornhub' ||
            v.id.startsWith('ph-') ||
            /pornhub\.com/i.test(v.sourceUrl || v.embedUrl || '');
          return {
            id: v.id,
            title: v.title,
            originalTitle: v.title,
            type: 'movie',
            category: 'adult',
            year: 2026,
            quality: v.quality || 'HD',
            rating: 9.0,
            matchRate: 98,
            duration: v.duration || 'HD',
            ageLimit: '18+',
            synopsis: `${v.categoryLabel} • Lecture directe`,
            genres: [v.categoryLabel, 'AdultZone'],
            poster: thumb,
            backdrop: thumb,
            directVideoUrl: iframeUrl,
            servers: [
              {
                id: isPh ? `${v.id}-ph` : `${v.id}-xv`,
                name: `Serveur 1 [18+ ${v.quality || 'HD'}]`,
                host: isPh ? 'pornhub' : 'xvideos',
                quality: (v.quality as any) || '1080p FHD',
                embedUrl: iframeUrl,
                status: 'online',
              },
            ],
          };
        });
        setFallbackAdultSimilar(mapped);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdultVideo, similarItems?.length]);

  // Helper: check if a target is already direct playable media
  const isDirectVideoMedia = (url?: string): boolean => {
    if (!url || typeof url !== 'string') return false;
    const clean = url.split('?')[0].toLowerCase();
    return clean.endsWith('.m3u8') || clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.includes('storage.googleapis.com');
  };

  // Stream Resolution Effect: extract directly on device first (0 VPS load), then fallback to edge/backend
  useEffect(() => {
    let isCancelled = false;
    setIsResolvingStream(true);
    setIsBuffering(true);
    setStreamHeaders(undefined);
    setProxyFallbackUrl('');
    setDirectMp4FallbackUrl('');
    usedProxyFallbackRef.current = false;
    triedNativeExoRef.current = false;

    const targetUrl = currentServer.directUrl || currentServer.embedUrl || episode?.directVideoUrl || media.directVideoUrl || '';

    const resolveStream = async () => {
      if (!targetUrl || !targetUrl.startsWith('http')) {
        if (!isCancelled) {
          setPlayerMode('native');
          setResolvedStreamUrl('');
          setEmbedSourceUrl('');
          setIsResolvingStream(false);
        }
        return;
      }

      const base = getBaseApiUrl();

      // 1. Client-side extraction via CapacitorHttp (uses phone IP, zero VPS bandwidth)
      const localRes = await extractStreamLocally(targetUrl).catch(() => null);
      if (isCancelled) return;

      if (localRes?.streamUrl) {
        if (localRes.requiresHeaders !== false && localRes.headers) {
          await registerNativeStreamHeaders(localRes.streamUrl, localRes.headers);
          if (isCancelled) return;
          setStreamHeaders(localRes.headers);
        } else {
          await clearNativeStreamHeaders();
          if (isCancelled) return;
          setStreamHeaders(undefined);
        }
        setDirectMp4FallbackUrl(localRes.fallbackUrl || '');
        const isPhStream =
          localRes.host === 'pornhub' ||
          /pornhub\.com|phncdn\.com/i.test(localRes.streamUrl) ||
          /pornhub\.com/i.test(targetUrl);
        const noVpsProxy =
          isClientOnlyHostUrl(localRes.streamUrl) ||
          isClientOnlyHostUrl(targetUrl) ||
          isDirectCdnNoProxy(localRes.streamUrl) ||
          isDirectCdnNoProxy(targetUrl);
        setProxyFallbackUrl(
          noVpsProxy
            ? ''
            : isPhStream
              ? `${base}/api/proxy-stream?url=${encodeURIComponent(localRes.streamUrl)}&referer=${encodeURIComponent('https://www.pornhub.com/')}&type=hls`
              : `${base}/api/proxy-stream?url=${encodeURIComponent(localRes.streamUrl)}`
        );
        setPlayerMode('native');
        setResolvedStreamUrl(localRes.streamUrl);
        setEmbedSourceUrl('');
        setIsResolvingStream(false);
        return;
      }

      await clearNativeStreamHeaders();

      // IP-locked host that could not be resolved on the phone: silently switch to the next server
      if (isClientOnlyHostUrl(targetUrl)) {
        if (isCancelled) return;
        const idx = allServers.findIndex(s => s.id === currentServer.id);
        if (idx !== -1 && idx + 1 < allServers.length) {
          setCurrentServer(allServers[idx + 1]);
        } else {
          setIsResolvingStream(false);
          setIsBuffering(false);
          setIsPlaying(false);
        }
        return;
      }

      // 2. Edge / Backend stream-url resolver (still plays direct streamUrl first, proxy only as last resort)
      try {
        const res = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(targetUrl)}`);
        const data = await res.json();
        if (isCancelled) return;
        setIsResolvingStream(false);

        if (data.success && data.streamUrl) {
          const isPh = data.host === 'pornhub' || /phncdn\.com|pornhub\.com/i.test(data.streamUrl) || /pornhub\.com/i.test(targetUrl);
          if (data.headers && !isDirectCdnNoProxy(data.streamUrl)) {
            await registerNativeStreamHeaders(data.streamUrl, data.headers);
            if (isCancelled) return;
            setStreamHeaders(data.headers);
          }
          setDirectMp4FallbackUrl(typeof data.mp4Url === 'string' ? data.mp4Url : '');
          setPlayerMode('native');
          const noVpsProxy =
            isDirectCdnNoProxy(data.streamUrl) ||
            isDirectCdnNoProxy(targetUrl);
          const resolvedProxy = data.proxyUrl
            ? `${base}${data.proxyUrl}`
            : `${base}/api/proxy-stream?url=${encodeURIComponent(data.streamUrl)}${isPh ? `&referer=${encodeURIComponent('https://www.pornhub.com/')}&type=hls` : ''}`;
          setProxyFallbackUrl(noVpsProxy ? '' : resolvedProxy);
          setResolvedStreamUrl(!Capacitor.isNativePlatform() && isPh && data.proxyUrl ? resolvedProxy : data.streamUrl);
          setEmbedSourceUrl('');
        } else {
          setPlayerMode('native');
          setResolvedStreamUrl(`${base}/api/proxy-stream?url=${encodeURIComponent(targetUrl)}`);
          setEmbedSourceUrl('');
        }
      } catch {
        if (isCancelled) return;
        setIsResolvingStream(false);
        setPlayerMode('native');
        setResolvedStreamUrl(`${base}/api/proxy-stream?url=${encodeURIComponent(targetUrl)}`);
        setEmbedSourceUrl('');
      }
    };

    resolveStream();

    return () => {
      isCancelled = true;
    };
  }, [currentServer.id, currentServer.embedUrl, currentServer.directUrl, episode?.id]);

  useEffect(() => {
    if (!adConfig.enabled) {
      setIsAdActive(false);
      setShowPauseBanner(false);
      setShowUpcomingAdWarning(false);
    }
  }, [adConfig.enabled]);

  // Ad countdown timer (Pre-Roll & Mid-Rolls)
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isAdActive) {
      timer = setInterval(() => {
        setAdCountdown(prev => {
          if (prev <= 1) {
            setCanSkipAd(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isAdActive]);

  // Watch-time tracker for embed mode to trigger YouTube-style mid-roll ads
  useEffect(() => {
    if (playerMode !== 'embed' || !adConfig.enabled || !adConfig.midRoll?.enabled || isAdActive || !isPlaying) return;
    const interval = setInterval(() => {
      setWatchSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [playerMode, adConfig.enabled, adConfig.midRoll?.enabled, isAdActive, isPlaying]);

  // Mid-roll trigger for Embed mode based on watchSeconds (ex: à 5min, 18min, 35min, 50min)
  useEffect(() => {
    if (playerMode !== 'embed' || !adConfig.enabled || !adConfig.midRoll?.enabled || isAdActive) return;

    const embedCuePoints = [300, 1080, 2100, 3000];

    for (const cue of embedCuePoints) {
      if (watchSeconds >= cue - 5 && watchSeconds < cue && !consumedMidRolls.has(cue)) {
        setShowUpcomingAdWarning(true);
      } else if (watchSeconds >= cue && !consumedMidRolls.has(cue)) {
        setShowUpcomingAdWarning(false);
        setConsumedMidRolls(prev => new Set(prev).add(cue));
        setCurrentAdType('midroll');
        setAdCountdown(adConfig.midRoll?.skipDelaySeconds || 5);
        setCanSkipAd(false);
        setIsAdActive(true);
        break;
      }
    }
  }, [watchSeconds, playerMode, adConfig.enabled, isAdActive, consumedMidRolls, adConfig.midRoll?.skipDelaySeconds]);

  const handleSkipAd = () => {
    setIsAdActive(false);
    setShowUpcomingAdWarning(false);
    resetControlsTimeout();
    if (videoRef.current && playerMode === 'native') {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      setIsPlaying(true);
    }
  };

  const handleStreamPlaybackFailure = useCallback(async () => {
    setIsBuffering(false);
    if (directMp4FallbackUrl && resolvedStreamUrl !== directMp4FallbackUrl) {
      setResolvedStreamUrl(directMp4FallbackUrl);
      return;
    }
    if (
      Capacitor.isNativePlatform() &&
      resolvedStreamUrl &&
      !resolvedStreamUrl.includes('/api/proxy-stream') &&
      !triedNativeExoRef.current
    ) {
      triedNativeExoRef.current = true;
      try {
        const res = await playWithNativeExoPlayer({
          url: resolvedStreamUrl,
          title: media.title,
          subtitle: episode?.title || '',
          headers: streamHeaders,
          startPositionSec:
            isPornhubVideo && (videoRef.current?.currentTime || 0) < 4.5
              ? 5
              : videoRef.current?.currentTime || 0,
        });
        if (res && !res.error) {
          if (videoRef.current && res.positionSec > 0) {
            videoRef.current.currentTime = res.positionSec;
            setCurrentTime(res.positionSec);
          }
          if (res.completed) {
            onEnded();
          }
          return;
        }
      } catch {
        // fall through to proxy/next server
      }
    }

    if (!usedProxyFallbackRef.current && proxyFallbackUrl && resolvedStreamUrl !== proxyFallbackUrl) {
      usedProxyFallbackRef.current = true;
      setResolvedStreamUrl(proxyFallbackUrl);
      return;
    }

    const currentIdx = allServers.findIndex(s => s.id === currentServer.id);
    if (currentIdx !== -1 && currentIdx + 1 < allServers.length) {
      setCurrentServer(allServers[currentIdx + 1]);
    } else {
      setIsPlaying(false);
    }
  }, [directMp4FallbackUrl, resolvedStreamUrl, media.title, episode?.title, streamHeaders, proxyFallbackUrl, allServers, currentServer.id, onEnded]);

  // Setup HLS or direct HTML5 stream for native mode
  useEffect(() => {
    if (playerMode !== 'native' || !resolvedStreamUrl) return;
    const video = videoRef.current;
    if (!video) return;

    if (isAdActive) return; // Wait until ad is finished or skipped

    setIsBuffering(true);

    if (resolvedStreamUrl.includes('.m3u8')) {
      if (Hls.isSupported()) {
        if (hlsRef.current) hlsRef.current.destroy();
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          startPosition: isPornhubVideo ? 5 : -1,
          startLevel: -1,
          capLevelToPlayerSize: true,
          maxBufferLength: 20,
          maxMaxBufferLength: 40,
          backBufferLength: 10,
        });
        hls.loadSource(resolvedStreamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          setIsBuffering(false);
          video.play().catch(() => {});
          setIsPlaying(true);
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            hls.destroy();
            handleStreamPlaybackFailure();
          }
        });
        hlsRef.current = hls;
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Native HLS (Safari / iOS / Android Chrome)
        video.src = resolvedStreamUrl;
        video.play().catch(() => {});
        setIsPlaying(true);
      }
    } else {
      // Standard MP4 stream
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.src = resolvedStreamUrl;
      video.load();
      video.play().catch(() => {});
      setIsPlaying(true);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [resolvedStreamUrl, isAdActive, playerMode]);

  // Video event handlers with YouTube-style Mid-Roll triggers
  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const dur = video.duration || 0;
    if (isPornhubVideo && !appliedStartOffsetRef.current && Number.isFinite(dur) && dur > 7) {
      if (video.currentTime < 4.5) {
        try { video.currentTime = 5; } catch {}
      }
      appliedStartOffsetRef.current = true;
    }
    setCurrentTime(video.currentTime);
    setDuration(dur);

    if (video.buffered.length > 0) {
      setBufferedTime(video.buffered.end(video.buffered.length - 1));
    }

    // Mid-Roll detection (3 à 4 publicités selon la longueur)
    if (adConfig.enabled && adConfig.midRoll?.enabled && dur > 120 && !isAdActive) {
      const percentages = adConfig.midRoll.cuePointsPercent || [0.2, 0.45, 0.7, 0.9];
      const cuePoints = percentages.map(p => Math.floor(dur * p));

      for (const cue of cuePoints) {
        if (video.currentTime >= cue - 5 && video.currentTime < cue && !consumedMidRolls.has(cue)) {
          setShowUpcomingAdWarning(true);
        } else if (video.currentTime >= cue && !consumedMidRolls.has(cue)) {
          setShowUpcomingAdWarning(false);
          setConsumedMidRolls(prev => new Set(prev).add(cue));
          video.pause();
          setIsPlaying(false);
          setCurrentAdType('midroll');
          setAdCountdown(adConfig.midRoll.skipDelaySeconds || 5);
          setCanSkipAd(false);
          setIsAdActive(true);
          break;
        }
      }
    }
  };

  const togglePlay = () => {
    if (playerMode === 'native') {
      const video = videoRef.current;
      if (!video) return;

      if (video.paused) {
        video.play().catch(() => {});
        setIsPlaying(true);
        setShowPauseBanner(false);
      } else {
        video.pause();
        setIsPlaying(false);
        if (adConfig.enabled && adConfig.pauseBanner?.enabled) {
          setShowPauseBanner(true);
        }
      }
    } else {
      // Embed mode toggle play/pause
      setIsPlaying(prev => {
        const next = !prev;
        if (!next) {
          if (adConfig.enabled && adConfig.pauseBanner?.enabled) {
            setShowPauseBanner(true);
          }
        } else {
          setShowPauseBanner(false);
        }
        return next;
      });
    }
    resetControlsTimeout();
  };

  const handleSeek = (seconds: number) => {
    const video = videoRef.current;
    if (!video || playerMode !== 'native') return;
    const target = Math.max(0, Math.min(duration, video.currentTime + seconds));
    video.currentTime = target;
    setCurrentTime(target);
    resetControlsTimeout();
  };

  const handleTimelineChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video || playerMode !== 'native') return;
    const target = parseFloat(e.target.value);
    video.currentTime = target;
    setCurrentTime(target);
  };

  // Double Tap Seeking (MovieBox Gesture)
  const handleTouchTap = (e: React.MouseEvent<HTMLElement>) => {
    if (isScreenLocked) return;

    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const isLeftSide = x < rect.width / 2;

    if (now - lastTapRef.current.time < 300) {
      // Double Tap detected!
      if (isLeftSide) {
        handleSeek(-10);
        setDoubleTapFeedback({ type: 'rewind', visible: true });
      } else {
        handleSeek(10);
        setDoubleTapFeedback({ type: 'forward', visible: true });
      }
      setTimeout(() => {
        setDoubleTapFeedback(prev => ({ ...prev, visible: false }));
      }, 700);
      lastTapRef.current = { time: 0, x: 0 };
    } else {
      lastTapRef.current = { time: now, x };
      // Single tap toggles HUD
      setShowControls(prev => !prev);
      if (!showControls) resetControlsTimeout();
    }
  };

  // Change Speed
  const handleSpeedSelect = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSpeedMenu(false);
    resetControlsTimeout();
  };

  // Basculer Plein Écran & Rotation Automatique via capteur d'orientation
  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!isFullscreen && !document.fullscreenElement) {
        manualLandscapeLockRef.current = true;
        await containerRef.current.requestFullscreen().catch(() => {});
        await setNativeOrientation('landscape');
        setIsFullscreen(true);
      } else {
        manualLandscapeLockRef.current = false;
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
        await setNativeOrientation('sensor');
        setIsFullscreen(false);
      }
    } catch (e) {
      console.warn('Orientation/Fullscreen error:', e);
    }
  };

  useEffect(() => {
    // Allow physical device orientation sensor to rotate video player automatically
    setNativeOrientation('sensor');

    const syncOrientationFromViewport = () => {
      const isLandscape = window.innerWidth > window.innerHeight;
      if (isLandscape) {
        setIsFullscreen(true);
      } else if (!manualLandscapeLockRef.current && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };

    const handleFsChange = () => {
      const isFs = !!document.fullscreenElement;
      if (!isFs && window.innerWidth <= window.innerHeight) {
        manualLandscapeLockRef.current = false;
        setIsFullscreen(false);
        setNativeOrientation('sensor');
      } else if (isFs) {
        setIsFullscreen(true);
      }
    };

    syncOrientationFromViewport();
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('resize', syncOrientationFromViewport);
    window.screen?.orientation?.addEventListener?.('change', syncOrientationFromViewport);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('resize', syncOrientationFromViewport);
      window.screen?.orientation?.removeEventListener?.('change', syncOrientationFromViewport);
      setNativeOrientation('portrait');
    };
  }, []);

  // Format MM:SS or HH:MM:SS
  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black flex items-center justify-center select-none overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleTouchTap(e);
      }}
    >
      {/* 🛡️ 1. PLAYBACK VIEWPORT: LECTEUR NATIF (HAUTEUR PAR DÉFAUT) */}
      <div className="w-full h-full flex items-center justify-center">
        <video
          ref={videoRef}
          className={`w-full h-full object-${aspectRatio} transition-all duration-200 cursor-pointer`}
          playsInline
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => setIsBuffering(true)}
          onLoadedMetadata={() => {
            const vid = videoRef.current;
            if (vid && isPornhubVideo && !appliedStartOffsetRef.current) {
              const dur = vid.duration;
              if (Number.isFinite(dur) && dur > 7) {
                if (vid.currentTime < 4.5) {
                  try { vid.currentTime = 5; } catch {}
                }
                appliedStartOffsetRef.current = true;
              } else if (Number.isFinite(dur) && dur > 0) {
                appliedStartOffsetRef.current = true;
              }
            }
          }}
          onCanPlay={() => {
            setIsBuffering(false);
            const vid = videoRef.current;
            if (vid && isPornhubVideo && !appliedStartOffsetRef.current) {
              const dur = vid.duration;
              if (Number.isFinite(dur) && dur > 7) {
                if (vid.currentTime < 4.5) {
                  try { vid.currentTime = 5; } catch {}
                }
                appliedStartOffsetRef.current = true;
              }
            }
          }}
          onLoadedData={() => setIsBuffering(false)}
          onPlaying={() => setIsBuffering(false)}
          onEnded={() => {
            setIsPlaying(false);
            onEnded();
          }}
          onError={() => {
            handleStreamPlaybackFailure();
          }}
          onClick={handleTouchTap}
        />
      </div>

      {/* 2. CHARGEMENT DISCRET SANS TEXTE DE CONNEXION DISTANTE */}
      {isResolvingStream && !isAdActive && (
        <div className="absolute inset-0 z-35 bg-black/40 pointer-events-none flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-3 border-white/20 border-t-white animate-spin" />
        </div>
      )}

      {/* 3. DOUBLE-TAP SEEKING ANIMATED RIPPLE BADGE */}
      {playerMode === 'native' && doubleTapFeedback.visible && (
        <div
          className={`absolute pointer-events-none top-1/2 -translate-y-1/2 flex flex-col items-center justify-center p-6 rounded-full bg-cyan-500/20 backdrop-blur-md border border-cyan-400/40 text-cyan-300 animate-ping duration-300 ${
            doubleTapFeedback.type === 'rewind' ? 'left-12' : 'right-12'
          }`}
        >
          {doubleTapFeedback.type === 'rewind' ? (
            <RotateCcw className="w-8 h-8" />
          ) : (
            <RotateCw className="w-8 h-8" />
          )}
          <span className="text-xs font-bold mt-1">10s</span>
        </div>
      )}

      {/* 4. BUFFERING SPINNER (NATIVE MODE) */}
      {isBuffering && !isAdActive && !isResolvingStream && playerMode === 'native' && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border-4 border-cyan-500/20 border-t-cyan-400 animate-spin" />
        </div>
      )}

      {/* 🟡 4. YOUTUBE-STYLE "ANNONCE DANS 5s..." PILL */}
      {showUpcomingAdWarning && !isAdActive && (
        <div className="absolute top-14 right-4 z-40 animate-pulse pointer-events-none">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-black text-[11px] font-black shadow-2xl border border-amber-300">
            <span className="w-2 h-2 rounded-full bg-black animate-ping" />
            <span>Publicité dans 5s...</span>
          </div>
        </div>
      )}

      {/* 🛡️ 5. CONTROLLED AD OVERLAY (PRE-ROLL & MID-ROLLS SEGMENTÉES) */}
      {isAdActive && adConfig.enabled && adConfig.preRoll && (
        <div className="absolute inset-0 z-40 bg-black flex flex-col justify-between p-6 bg-gradient-to-t from-black via-black/85 to-black/70 animate-fadeIn">
          {/* Ad Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-extrabold text-[10px] tracking-wider uppercase">
                {currentAdType === 'midroll' ? 'Publicité en cours' : 'Annonce'}
              </span>
              <span className="text-xs text-slate-300 font-medium">
                {adConfig.preRoll.title || "Sponsor Partenaire"}
              </span>
            </div>

            {/* Skip Ad Button (YouTube style) */}
            {canSkipAd ? (
              <button
                onClick={handleSkipAd}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs shadow-xl active:scale-95 transition-all"
              >
                <span>Passer l'annonce</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="px-3.5 py-1.5 rounded-xl bg-black/70 border border-white/15 text-xs text-slate-200 font-semibold shadow-md">
                Passer dans <span className="text-amber-400 font-black">{adCountdown}s</span>
              </div>
            )}
          </div>

          {/* Ad Media Center (Lit la vraie vidéo pré-roll 15s+ avec bouton Passer après 5s) */}
          <div className="flex-1 flex flex-col items-center justify-center max-w-lg mx-auto text-center my-4">
            <div className="w-full aspect-video rounded-2xl overflow-hidden shadow-2xl border border-white/10 relative bg-black">
              {adConfig.preRoll.videoUrl ? (
                <video
                  src={adConfig.preRoll.videoUrl}
                  poster={adConfig.preRoll.poster}
                  autoPlay
                  playsInline
                  onEnded={handleSkipAd}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={adConfig.preRoll.poster}
                  alt="Sponsor"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-4">
                <p className="text-sm font-bold text-white text-left">
                  {adConfig.preRoll.title}
                </p>
              </div>
            </div>
          </div>

          {/* Ad Footer CTA */}
          <div className="flex items-center justify-end border-t border-white/10 pt-4">
            <a
              href={adConfig.preRoll.targetUrl || "https://koda.app"}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 font-semibold"
            >
              <span>En savoir plus</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* 6. CONTROLLED NATIVE PAUSE BANNER */}
      {showPauseBanner && adConfig.enabled && adConfig.pauseBanner?.enabled && !isPlaying && adConfig.pauseBanner && (
        <div
          className={`absolute ${
            isAdultVideo && adultSimilarList.length > 0 ? 'bottom-44' : 'bottom-20'
          } inset-x-4 max-w-sm mx-auto z-40 p-3.5 rounded-2xl bg-[#0f172a]/95 backdrop-blur-xl border border-white/15 shadow-2xl flex items-center gap-3 animate-in fade-in zoom-in-95 duration-200`}
        >
          <img
            src={adConfig.pauseBanner.imageUrl}
            alt="Ad"
            className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
          />
          <div className="flex-1 min-w-0">
            <span className="text-[9px] font-bold text-amber-400 uppercase tracking-wider">Sponsorisé</span>
            <h4 className="text-xs font-bold text-white truncate">{adConfig.pauseBanner.title}</h4>
            <p className="text-[10px] text-slate-300 line-clamp-1">{adConfig.pauseBanner.subtitle}</p>
            <div className="flex items-center gap-2 mt-2">
              <a
                href={adConfig.pauseBanner.targetUrl || '#'}
                target="_blank"
                rel="noreferrer"
                className="text-[10px] font-bold text-cyan-400 hover:underline"
              >
                {adConfig.pauseBanner.ctaText || "Découvrir"} →
              </a>
              <button
                onClick={() => {
                  setShowPauseBanner(false);
                  togglePlay();
                }}
                className="px-2.5 py-0.5 rounded-md bg-emerald-400 hover:bg-emerald-300 text-black text-[10px] font-black active:scale-95 transition-transform"
              >
                Reprendre ▶
              </button>
            </div>
          </div>
          <button
            onClick={() => setShowPauseBanner(false)}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300"
            title="Fermer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 7. FLOATING UNLOCK BUTTON WHEN SCREEN IS LOCKED */}
      {isScreenLocked && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 animate-fadeIn">
          <button
            onClick={() => {
              setIsScreenLocked(false);
              setShowControls(true);
            }}
            className="px-4 py-2 rounded-full bg-amber-400 text-black font-black text-xs flex items-center gap-2 shadow-2xl active:scale-95 border-none"
          >
            <Unlock className="w-4 h-4" />
            <span>Déverrouiller l'écran</span>
          </button>
        </div>
      )}

      {/* 8. HUD OVERLAYS (TOP BAR, BOTTOM BAR, GESTURES) */}
      {!isScreenLocked && showControls && !isAdActive && (
        <div className="absolute inset-0 z-30 flex flex-col justify-between p-3 pointer-events-none animate-fadeIn">
          {/* TOP BAR */}
          <div className="flex items-center justify-between pointer-events-auto bg-gradient-to-b from-black/90 via-black/50 to-transparent p-2 rounded-xl">
            {/* Back Button & Title */}
            <div className="flex items-center gap-2.5 min-w-0 pr-3">
              <button
                onClick={onBack}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-white border border-white/10 shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-white truncate drop-shadow">
                    {episode ? episode.title : media.title}
                  </h3>
                  <span className="px-1.5 py-0.2 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black text-[8.5px] shadow-sm flex-shrink-0">
                    4K
                  </span>
                </div>
                <p className="text-[10px] text-cyan-300 font-medium truncate">
                  {episode ? `${media.title} • Épisode ${episode.episodeNumber}` : (media.type === 'series' ? 'Série' : 'Film')}
                </p>
              </div>
            </div>

            {/* Quick Action Menus: Server Switcher, Fullscreen */}
            <div className="flex items-center gap-2">
              {/* Server Selector Menu */}
              {allServers.length > 1 && (
                <div className="relative">
                  <button
                    onClick={() => setShowServerMenu(prev => !prev)}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-white flex items-center gap-1 active:scale-95"
                    title="Changer de lecteur"
                  >
                    <Server className="w-3 h-3 text-cyan-400" />
                    <span className="truncate max-w-[80px]">{currentServer.name || 'Serveur'}</span>
                  </button>
                  {showServerMenu && (
                    <div className="absolute right-0 top-8 w-52 py-1 rounded-xl bg-slate-900/95 border border-white/15 shadow-2xl backdrop-blur-xl z-50">
                      <div className="px-3 py-1 text-[9px] font-bold text-slate-400 uppercase tracking-wider border-b border-white/10">
                        Lecteurs Disponibles
                      </div>
                      {allServers.map((srv, idx) => (
                        <button
                          key={srv.id || idx}
                          onClick={() => {
                            setCurrentServer(srv);
                            setShowServerMenu(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between hover:bg-white/10 ${
                            currentServer.id === srv.id ? 'text-cyan-400 bg-cyan-950/40' : 'text-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-[11px]">{srv.name || `Serveur ${idx + 1}`}</div>
                            <div className="text-[9px] text-slate-400">{srv.quality || '1080p'} • {srv.language || 'VF'}</div>
                          </div>
                          {currentServer.id === srv.id && <Check className="w-3 h-3 text-cyan-400 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Fullscreen Button */}
              <button
                onClick={toggleFullscreen}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white active:scale-95 border border-white/10"
                title="Plein écran"
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* CENTER CONTROLS (PLAY / PAUSE & SEEK) */}
          <div className="flex items-center justify-center gap-8 pointer-events-auto">
            {playerMode === 'native' && (
              <button
                onClick={() => handleSeek(-10)}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 active:scale-90 transition-all flex items-center justify-center text-white border border-white/10"
                title="Reculer de 10s"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={togglePlay}
              className="w-14 h-14 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 flex items-center justify-center shadow-xl shadow-cyan-500/40 active:scale-90 transition-all"
              title={isPlaying ? "Mettre en pause" : "Lire"}
            >
              {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
            </button>

            {playerMode === 'native' && (
              <button
                onClick={() => handleSeek(10)}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 active:scale-90 transition-all flex items-center justify-center text-white border border-white/10"
                title="Avancer de 10s"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* BOTTOM BAR: TIMELINE (NATIVE MODE) OR NEXT EPISODE */}
          <div className="pointer-events-auto bg-gradient-to-t from-black/90 via-black/60 to-transparent p-2.5 rounded-2xl">
            {playerMode === 'native' && (
              <div className="flex items-center gap-2.5 mb-2">
                <span className="text-[11px] font-medium text-slate-300 w-10 text-right">
                  {formatTime(currentTime)}
                </span>

                <div className="relative flex-1 flex items-center">
                  <div
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-white/20 rounded-full pointer-events-none"
                    style={{ width: `${(bufferedTime / (duration || 1)) * 100}%` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    step={0.1}
                    value={currentTime}
                    onChange={handleTimelineChange}
                    className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-cyan-400 focus:outline-none"
                  />
                </div>

                <span className="text-[11px] font-medium text-slate-400 w-10">
                  {formatTime(duration)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-end">
              {onNextEpisode && (
                <button
                  onClick={onNextEpisode}
                  className="flex items-center gap-1 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white active:scale-95 border border-white/10"
                >
                  <span>Épisode suivant</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isAdultVideo && adultSimilarList.length > 0 && (showControls || !isPlaying) && (
              <div
                className="mt-2 pt-2 border-t border-white/10"
                onClick={(e) => e.stopPropagation()}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  resetControlsTimeout();
                }}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-0.5 mb-1.5">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/90">
                    Vidéos similaires ({adultSimilarList.length})
                  </span>
                  <span className="text-[9.5px] text-slate-400">Glisser ← →</span>
                </div>
                <div
                  className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x pb-0.5"
                  onScroll={() => resetControlsTimeout()}
                >
                  {adultSimilarList.map((sim) => (
                    <button
                      key={sim.id}
                      type="button"
                      onTouchStart={() => prefetchAdultStream(sim.directVideoUrl || '')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSwitchMedia?.(sim);
                      }}
                      className="shrink-0 w-36 sm:w-40 snap-start rounded-xl overflow-hidden bg-zinc-900/95 border border-white/15 hover:border-white/40 active:scale-95 transition-all text-left cursor-pointer"
                    >
                      <div className="relative aspect-video w-full bg-black overflow-hidden">
                        <img
                          src={sim.poster}
                          alt={sim.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-white/95 text-black text-[8px] font-black leading-none">
                          {sim.duration || 'HD'}
                        </span>
                        <span className="absolute bottom-1 left-1.5 right-1.5 text-[9.5px] font-bold text-white line-clamp-1 leading-tight drop-shadow">
                          {sim.title}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
