import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Heart,
  Share2,
  Download,
  MessageSquare,
  Send,
  Star,
  ThumbsUp,
  Loader2,
  Check,
  AlertCircle,
  Sparkles,
  X,
  ChevronDown,
  ChevronUp,
  UserPlus,
  LogIn,
  CornerDownRight,
  Megaphone,
  Crown,
} from 'lucide-react';
import Hls from 'hls.js';
import { Capacitor } from '@capacitor/core';
import {
  AdultVideoItem,
  RealComment,
  fetchAdultSimilarVideos,
  fetchAdultVideos,
  fetchRealComments,
  postRealComment,
  likeRealComment,
  getAdultEmbedUrl,
  resolveAdultThumbUrl,
  getBaseApiUrl,
  recordAdultWatchedId,
  hasExceededAdultFreeQuota,
} from '../services/api';
import { extractStreamLocally } from '../services/nativeStreamExtractor';
import {
  registerNativeStreamHeaders,
  clearNativeStreamHeaders,
  playWithNativeExoPlayer,
} from '../services/nativeVideoPlayer';
import { setNativeOrientation } from '../services/otaUpdate';
import { getUserSettings, resolveMaxHlsHeightCap } from '../services/userSettings';
import {
  enqueueVideoDownload,
  subscribeActiveDownloads,
  cancelActiveDownload,
  getActiveDownloads,
} from '../services/videoDownloader';
import {
  getOfflineDownloadById,
  checkFreeDownloadQuota,
  checkRewardedDownloadQuota,
  recordDailyRewardedDownload,
} from '../services/downloadsDb';
import { ProgressiveImage } from '../components/ProgressiveImage';
import { AdultPreviewCard, useAdultGrazePreview } from '../components/AdultPreviewCard';
import { VastPreRollOverlay } from '../components/VastPreRollOverlay';
import { RewardedVastOverlay } from '../components/RewardedVastOverlay';
import { ExoClickAdultBanner } from '../components/ExoClickAdultBanner';
import { InPlayerOverlayAd } from '../components/InPlayerOverlayAd';
import { canTriggerAdCooldown, markAdTriggered, resolveVastAd, fireVastBeacons, ParsedVastAd } from '../services/vastPlayer';
import { AdConfig } from '../types';
import { trackEvent } from '../services/analytics';

const ADULT_FAV_KEY = 'koda_adult_favorites_v1';
const ADULT_HIST_KEY = 'koda_adult_history_v1';

interface AdultVideoDetailScreenProps {
  video: AdultVideoItem;
  fallbackVideos?: AdultVideoItem[];
  isVip?: boolean;
  commercializationEnabled?: boolean;
  maxDailyDownloads?: number;
  adConfig?: AdConfig;
  adultProConfig?: {
    proOnly: boolean;
    freeVideoLimit: number;
    proTitle?: string;
    proMessage?: string;
  };
  currentUser?: {
    id: string;
    username: string;
    email?: string;
  } | null;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onBack: () => void;
  onSelectVideo: (nextVideo: AdultVideoItem) => void;
  onOpenVip?: () => void;
}

function readStoredAdultList(key: string): AdultVideoItem[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AdultVideoDetailScreen: React.FC<AdultVideoDetailScreenProps> = ({
  video,
  fallbackVideos = [],
  isVip = false,
  commercializationEnabled = false,
  maxDailyDownloads = 2,
  adConfig,
  adultProConfig,
  currentUser = null,
  onOpenAuth,
  onBack,
  onSelectVideo,
  onOpenVip,
}) => {
  const topAnchorRef = useRef<HTMLDivElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const controlsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commentSectionRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);
  const usedProxyRef = useRef<boolean>(false);
  const adultTrackedRef = useRef<string>('');
  const appliedStartOffsetRef = useRef<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const isPornhubSource = useMemo(
    () =>
      video.source === 'pornhub' ||
      video.id.startsWith('ph-') ||
      /pornhub\.com/i.test(video.sourceUrl || video.embedUrl || ''),
    [video]
  );

  // Déclare « en train de regarder » pour le heartbeat live du back-office (adulte inclus)
  useEffect(() => {
    const w = window as any;
    w.__kodaNowWatching = { id: video.id, title: video.title, type: 'adult' };
    return () => {
      if (w.__kodaNowWatching?.id === video.id) delete w.__kodaNowWatching;
    };
  }, [video.id, video.title]);

  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string>('');
  const [proxyFallbackUrl, setProxyFallbackUrl] = useState<string>('');
  const [mp4FallbackUrl, setMp4FallbackUrl] = useState<string>('');
  const [streamHeaders, setStreamHeaders] = useState<Record<string, string> | undefined>(undefined);
  const [isResolving, setIsResolving] = useState<boolean>(true);
  const [streamError, setStreamError] = useState<string | null>(null);

  const [hasStarted, setHasStarted] = useState<boolean>(true);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isUserPaused, setIsUserPaused] = useState<boolean>(false);
  const [pauseAdFilled, setPauseAdFilled] = useState<boolean>(false);
  const [pauseVastAd, setPauseVastAd] = useState<ParsedVastAd | null>(null);
  const [pauseAdMode, setPauseAdMode] = useState<'video' | 'image'>('video');
  const pauseCountRef = useRef<number>(0);
  const [showEndScreen, setShowEndScreen] = useState<boolean>(false);
  const [showProDownloadLimitModal, setShowProDownloadLimitModal] = useState<boolean>(false);
  const [showRewardedDownloadAd, setShowRewardedDownloadAd] = useState<boolean>(false);
  const [showQualityPickerModal, setShowQualityPickerModal] = useState<boolean>(false);
  const [loadingQualityOptions, setLoadingQualityOptions] = useState<boolean>(false);
  const [qualityOptions, setQualityOptions] = useState<Array<{
    id: string;
    height: number;
    label: string;
    badge: string;
    subtitle: string;
    url: string;
    type: 'mp4' | 'hls';
    sizeBytes: number;
    sizeLabel: string;
    headers?: Record<string, string>;
  }>>([]);
  const [qualityPickerError, setQualityPickerError] = useState<string | null>(null);
  const pendingRewardedBypassRef = useRef<boolean>(false);
  const [tickerDismissed, setTickerDismissed] = useState<boolean>(false);
  const pauseVastImpressionRef = useRef<string>('');
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);

  const [toastMsg, setToastMsg] = useState<string>('');
  const [showProUpgradeModal, setShowProUpgradeModal] = useState<boolean>(false);
  const [showDownloadAuthModal, setShowDownloadAuthModal] = useState<boolean>(false);

  // Réinitialisation unique des cooldowns pub AdultZone sur OTA 1.0.84 pour tester immédiatement les 4 nouvelles zones ExoClick Adult
  useEffect(() => {
    try {
      if (!localStorage.getItem('koda_adult_ad_reset_1084')) {
        localStorage.setItem('koda_adult_ad_reset_1084', '1');
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i) || '';
          if (k.includes('ad_cooldown') || k.includes('koda_ad_cd') || k.includes('koda_adult_watched')) {
            localStorage.removeItem(k);
          }
        }
      }
    } catch {}
  }, []);

  // AdultZone 18+ VAST Pre-Roll / Mid-Roll / Post-Roll (ExoClick Adult 18+, jamais pour les VIP)
  const exoAdultConfig = adConfig?.proStrategy?.exoClickAdult;
  const exoVastUrl =
    !isVip && adConfig?.enabled && exoAdultConfig?.enabled && exoAdultConfig?.vastTagUrl?.trim()
      ? exoAdultConfig.vastTagUrl.trim()
      : '';
  const exoAdultVerticalVastUrl =
    String((exoAdultConfig as any)?.verticalVastTagUrl || '').trim() ||
    'https://s.magsrv.com/v1/vast.php?idzone=6154674';
  const exoAdultBannerZoneId =
    String((exoAdultConfig as any)?.bannerZoneId || '').trim() || '6154670';
  const exoAdultPauseZoneId =
    String((exoAdultConfig as any)?.pauseBannerZoneId || '').trim() || '6154672';
  const [isExoVastActive, setIsExoVastActive] = useState<boolean>(false);
  const [adultVastPhase, setAdultVastPhase] = useState<'preroll' | 'midroll' | 'postroll'>('preroll');
  const midRollTriggeredRef = useRef<boolean>(false);
  const postRollTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    setIsUserPaused(false);
    setPauseVastAd(null);
    setShowEndScreen(false);
    setTickerDismissed(false);
    pauseVastImpressionRef.current = '';
    midRollTriggeredRef.current = false;
    postRollTriggeredRef.current = false;
    if (!exoVastUrl || exoAdultConfig?.preRollEnabled === false) {
      setIsExoVastActive(false);
      return;
    }
    const freqMin = Number(exoAdultConfig?.frequencyMinutes ?? 0);
    if (canTriggerAdCooldown('exoclick_vast', freqMin)) {
      markAdTriggered('exoclick_vast');
      setAdultVastPhase('preroll');
      setIsExoVastActive(true);
    } else {
      setIsExoVastActive(false);
    }
  }, [video.id, exoVastUrl]);

  // Charge une vraie publicité HilltopAds 18+ (VAST MP4 + lien cliquable) dès que l'utilisateur met pause
  useEffect(() => {
    if (!isUserPaused || isPlaying || isVip || !adConfig?.enabled || !exoVastUrl) return;
    let cancelled = false;
    resolveVastAd(exoVastUrl, 0, 'https://koda-app.site/adult/')
      .then((parsed) => {
        if (cancelled || !parsed?.mediaUrl) return;
        setPauseVastAd(parsed);
        if (pauseVastImpressionRef.current !== parsed.mediaUrl) {
          pauseVastImpressionRef.current = parsed.mediaUrl;
          fireVastBeacons(parsed.impressions);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isUserPaused, isPlaying, isVip, adConfig?.enabled, exoVastUrl]);

  // Favorites synced with AdultZoneScreen localStorage
  const [isFavorite, setIsFavorite] = useState<boolean>(() =>
    readStoredAdultList(ADULT_FAV_KEY).some((x) => x.id === video.id)
  );

  // Downloads state
  const downloadKey = `adult_${video.id}`;
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [isDownloaded, setIsDownloaded] = useState<boolean>(() => Boolean(getOfflineDownloadById(downloadKey)));

  // Comments synced with backend /api/comments/:mediaId
  const [comments, setComments] = useState<RealComment[]>([]);
  const [showCommentsPanel, setShowCommentsPanel] = useState<boolean>(false);
  const [newCommentText, setNewCommentText] = useState<string>('');
  const [newCommentRating, setNewCommentRating] = useState<number>(5);
  const [replyingTo, setReplyingTo] = useState<{ id: string; author: string } | null>(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);

  const totalCommentsCount = useMemo(
    () => comments.reduce((acc, c) => acc + 1 + (Array.isArray(c.replies) ? c.replies.length : 0), 0),
    [comments]
  );

  // Similar Videos (>= 9, diversified across categories) — hydrate immediately from fallbackVideos so covers load at t=0ms
  const [similarVideos, setSimilarVideos] = useState<AdultVideoItem[]>(() =>
    (fallbackVideos || []).filter((x) => x.id !== video.id).slice(0, 12)
  );
  const [loadingSimilar, setLoadingSimilar] = useState<boolean>(
    () => !(fallbackVideos && fallbackVideos.length > 0)
  );
  const similarPreview = useAdultGrazePreview(
    similarVideos,
    !loadingSimilar && similarVideos.length > 0,
    false
  );

  const embedUrl = useMemo(() => getAdultEmbedUrl(video), [video]);
  const thumbUrl = useMemo(() => resolveAdultThumbUrl(video.thumbnail), [video.thumbnail]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? '' : cur)), 2800);
  }, []);

  // Scroll to top & record history whenever video switches
  useEffect(() => {
    topAnchorRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
    setIsFavorite(readStoredAdultList(ADULT_FAV_KEY).some((x) => x.id === video.id));
    setIsDownloaded(Boolean(getOfflineDownloadById(`adult_${video.id}`)));
    setCurrentTime(0);
    setDuration(0);
    setStreamError(null);
    appliedStartOffsetRef.current = false;
    setHasStarted(true);
    setIsPlaying(false);
    setShowControls(true);

    // Save to AdultZone history
    const hist = readStoredAdultList(ADULT_HIST_KEY);
    const nextHist = [video, ...hist.filter((h) => h.id !== video.id)].slice(0, 60);
    try {
      localStorage.setItem(ADULT_HIST_KEY, JSON.stringify(nextHist));
    } catch {}
  }, [video]);

  // Subscribe to background download progress
  useEffect(() => {
    const unsub = subscribeActiveDownloads((list) => {
      const found = list.find((d) => d.id === downloadKey);
      setDownloadProgress(found ? found.progress : null);
      setIsDownloaded(Boolean(getOfflineDownloadById(downloadKey)));
    });
    return unsub;
  }, [downloadKey]);

  // Load real comments for this adult video
  useEffect(() => {
    let cancelled = false;
    setShowCommentsPanel(false);
    setReplyingTo(null);
    fetchRealComments(video.id)
      .then((list) => {
        if (!cancelled) setComments(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [video.id]);

  // Load >= 9 diversified similar videos (same category + at least 3-4 from other categories)
  useEffect(() => {
    let cancelled = false;
    setLoadingSimilar(true);

    const buildFallbackDiversified = (pool: AdultVideoItem[]): AdultVideoItem[] => {
      const cleanPool = pool.filter((x) => x.id !== video.id);
      const sameCat = cleanPool.filter((x) => x.categorySlug === video.categorySlug);
      const otherCat = cleanPool.filter((x) => x.categorySlug !== video.categorySlug);
      const out: AdultVideoItem[] = [];
      const pushUnique = (item: AdultVideoItem) => {
        if (!out.some((o) => o.id === item.id)) out.push(item);
      };
      sameCat.slice(0, 12).forEach(pushUnique);
      otherCat.slice(0, 12).forEach(pushUnique);
      [...sameCat, ...otherCat].forEach((x) => {
        if (out.length < 24) pushUnique(x);
      });
      return out.slice(0, 24);
    };

    fetchAdultSimilarVideos(video.id, 24)
      .then(async (apiList) => {
        if (cancelled) return;
        if (apiList.length >= 16) {
          setSimilarVideos(apiList);
          setLoadingSimilar(false);
          return;
        }
        // Fallback merge with category/all catalog if API returned fewer than 16
        const broad = await fetchAdultVideos({ category: 'all', page: 1, limit: 36 }).catch(() => ({ videos: [] as AdultVideoItem[] }));
        if (cancelled) return;
        const mergedPool = [...apiList, ...fallbackVideos, ...(broad.videos || [])];
        setSimilarVideos(buildFallbackDiversified(mergedPool));
        setLoadingSimilar(false);
      })
      .catch(() => {
        if (!cancelled) {
          setSimilarVideos(buildFallbackDiversified(fallbackVideos));
          setLoadingSimilar(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [video.id, video.categorySlug, fallbackVideos]);

  // Resolve playable stream (phone local extractor first for zero VPS lag, proxy/backend fallback)
  const resolveStream = useCallback(async () => {
    let cancelled = false;
    setIsResolving(true);
    setIsBuffering(true);
    setStreamError(null);
    setResolvedStreamUrl('');
    setProxyFallbackUrl('');
    setMp4FallbackUrl('');
    setStreamHeaders(undefined);
    usedProxyRef.current = false;

    const targetUrl = embedUrl || video.sourceUrl;
    if (!targetUrl || !targetUrl.startsWith('http')) {
      setStreamError('Source vidéo introuvable');
      setIsResolving(false);
      setIsBuffering(false);
      return () => {
        cancelled = true;
      };
    }

    const base = getBaseApiUrl();
    const isPh =
      video.source === 'pornhub' ||
      video.id.startsWith('ph-') ||
      /pornhub\.com/i.test(targetUrl);

    try {
      // 1. Local phone IP extraction via CapacitorHttp (fastest, avoids VPS bottleneck)
      const localRes = await extractStreamLocally(targetUrl).catch(() => null);
      if (cancelled) return () => {};

      if (localRes?.streamUrl) {
        if (localRes.requiresHeaders !== false && localRes.headers) {
          await registerNativeStreamHeaders(localRes.streamUrl, localRes.headers);
          if (cancelled) return () => {};
          setStreamHeaders(localRes.headers);
        } else {
          await clearNativeStreamHeaders();
        }
        setMp4FallbackUrl(localRes.fallbackUrl || '');
        setProxyFallbackUrl(
          isPh
            ? `${base}/api/proxy-stream?url=${encodeURIComponent(localRes.streamUrl)}&referer=${encodeURIComponent('https://www.pornhub.com/')}&type=hls`
            : `${base}/api/proxy-stream?url=${encodeURIComponent(localRes.streamUrl)}`
        );
        setResolvedStreamUrl(localRes.streamUrl);
        setIsResolving(false);
        return () => {
          cancelled = true;
        };
      }

      await clearNativeStreamHeaders();

      // 2. Backend / Edge resolver fallback
      const res = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(targetUrl)}`);
      const data = await res.json();
      if (cancelled) return () => {};

      if (data?.success && data.streamUrl) {
        if (data.headers) {
          await registerNativeStreamHeaders(data.streamUrl, data.headers);
          setStreamHeaders(data.headers);
        }
        const resolvedProxy = data.proxyUrl
          ? `${base}${data.proxyUrl}`
          : `${base}/api/proxy-stream?url=${encodeURIComponent(data.streamUrl)}${isPh ? `&referer=${encodeURIComponent('https://www.pornhub.com/')}&type=hls` : ''}`;
        setMp4FallbackUrl(typeof data.mp4Url === 'string' ? data.mp4Url : '');
        setProxyFallbackUrl(resolvedProxy);
        setResolvedStreamUrl(!Capacitor.isNativePlatform() && isPh && resolvedProxy ? resolvedProxy : data.streamUrl);
        setIsResolving(false);
        return () => {
          cancelled = true;
        };
      }

      setStreamError('Flux vidéo momentanément indisponible');
      setIsResolving(false);
      setIsBuffering(false);
    } catch {
      if (!cancelled) {
        setStreamError('Impossible de charger ce flux vidéo');
        setIsResolving(false);
        setIsBuffering(false);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [embedUrl, video.id, video.source, video.sourceUrl]);

  useEffect(() => {
    resolveStream();
  }, [resolveStream]);

  // Uniform 3-second auto-hide controls on Play; reappear ONLY on tap, hide 3s later
  const scheduleControlsHide = useCallback(() => {
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    controlsTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3000);
  }, []);

  useEffect(() => {
    if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    if (isPlaying && showControls) {
      controlsTimerRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
    return () => {
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    };
  }, [isPlaying, showControls]);

  const handlePlayerSurfaceTap = () => {
    setShowControls((prev) => {
      const next = !prev;
      if (next && isPlaying) {
        scheduleControlsHide();
      } else if (controlsTimerRef.current) {
        clearTimeout(controlsTimerRef.current);
      }
      return next;
    });
  };

  // Attach HLS / MP4 source to <video> element
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !resolvedStreamUrl || !hasStarted) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls = resolvedStreamUrl.includes('.m3u8') || resolvedStreamUrl.includes('type=hls');
    if (isHls && Hls.isSupported()) {
      const uSettings = getUserSettings();
      const heightCap = resolveMaxHlsHeightCap(uSettings);
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        startFragPrefetch: !uSettings.dataSaver,
        startPosition: isPornhubSource ? 5 : -1,
        maxBufferLength: uSettings.dataSaver ? 10 : 15,
        maxMaxBufferLength: uSettings.dataSaver ? 20 : 30,
        manifestLoadingTimeOut: 9000,
        fragLoadingTimeOut: 12000,
      });
      hlsRef.current = hls;
      hls.loadSource(resolvedStreamUrl);
      hls.attachMedia(vid);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (heightCap && Array.isArray(hls.levels) && hls.levels.length > 1) {
          let targetIdx = 0;
          for (let li = 0; li < hls.levels.length; li++) {
            const h = Number(hls.levels[li]?.height || 0);
            if (h > 0 && h <= heightCap) targetIdx = li;
          }
          hls.autoLevelCapping = targetIdx;
          hls.currentLevel = targetIdx;
        }
        setIsBuffering(false);
        if (!isExoVastActive) {
          vid.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data?.fatal) return;
        if (!usedProxyRef.current && proxyFallbackUrl && proxyFallbackUrl !== resolvedStreamUrl) {
          usedProxyRef.current = true;
          hls.destroy();
          setResolvedStreamUrl(proxyFallbackUrl);
        } else if (mp4FallbackUrl && mp4FallbackUrl !== resolvedStreamUrl) {
          hls.destroy();
          setResolvedStreamUrl(mp4FallbackUrl);
        } else {
          setStreamError('Erreur de lecture vidéo');
          setIsBuffering(false);
        }
      });
    } else {
      vid.src = resolvedStreamUrl;
      if (!isExoVastActive) {
        vid.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [resolvedStreamUrl, hasStarted, proxyFallbackUrl, mp4FallbackUrl]);

  const togglePlayPause = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      setIsUserPaused(false);
      setShowEndScreen(false);
      vid.play().then(() => {
        setIsPlaying(true);
        setShowControls(true);
        scheduleControlsHide();
      }).catch(() => {});
    } else {
      vid.pause();
      pauseCountRef.current += 1;
      setPauseAdMode(pauseCountRef.current % 2 === 1 ? 'video' : 'image');
      setIsUserPaused(true);
      setIsPlaying(false);
      setShowControls(true);
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
    }
  };

  const skipBy = (delta: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = Math.max(0, Math.min(vid.duration || 0, vid.currentTime + delta));
    setShowControls(true);
    if (isPlaying) scheduleControlsHide();
  };

  const toggleFullscreen = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextFs = !isFullscreen;
    setIsFullscreen(nextFs);
    if (nextFs) setTickerDismissed(false);
    const el = playerContainerRef.current;
    try {
      if (nextFs && el?.requestFullscreen) {
        await el.requestFullscreen();
      } else if (!nextFs && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {}
    await setNativeOrientation(nextFs ? 'landscape' : 'portrait').catch(() => {});
  };

  useEffect(() => {
    const syncFsState = () => {
      const docFs = Boolean(
        document.fullscreenElement || (document as any).webkitFullscreenElement
      );
      const isLandscape = window.innerWidth > window.innerHeight && window.innerWidth >= 500;
      const nextFs = docFs || isLandscape;
      setIsFullscreen((prev) => {
        if (!prev && nextFs) setTickerDismissed(false);
        return nextFs;
      });
    };
    const onFsChange = () => {
      const fs = Boolean(
        document.fullscreenElement || (document as any).webkitFullscreenElement
      );
      if (!fs && window.innerWidth <= window.innerHeight) {
        setIsFullscreen(false);
        setNativeOrientation('portrait').catch(() => {});
      } else if (fs) {
        setIsFullscreen(true);
        setTickerDismissed(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    window.addEventListener('resize', syncFsState);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      window.removeEventListener('resize', syncFsState);
      setNativeOrientation('portrait').catch(() => {});
    };
  }, []);

  const handleToggleFav = () => {
    const cur = readStoredAdultList(ADULT_FAV_KEY);
    const exists = cur.some((x) => x.id === video.id);
    const next = exists ? cur.filter((x) => x.id !== video.id) : [video, ...cur];
    try {
      localStorage.setItem(ADULT_FAV_KEY, JSON.stringify(next));
    } catch {}
    setIsFavorite(!exists);
    showToast(!exists ? 'Ajouté aux favoris AdultZone' : 'Retiré des favoris');
  };

  const handleShare = async () => {
    const payload = {
      title: video.title,
      text: `Regarde ${video.title} sur Koda AdultZone`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(video.sourceUrl || window.location.href);
      showToast('Lien copié dans le presse-papier');
    } catch {
      showToast('Partage indisponible');
    }
  };

  const startDownloadWithQuality = (
    chosen: { url: string; height?: number; label?: string; headers?: Record<string, string> },
    isRewardedBypass: boolean
  ) => {
    const effectiveHeaders =
      chosen.headers ||
      streamHeaders ||
      (isPornhubSource ? { Referer: 'https://www.pornhub.com/' } : undefined);
    const suffix = chosen.height ? `_${chosen.height}p` : '';
    showToast(`⏳ Téléchargement ${chosen.height ? `${chosen.height}p ` : ''}démarré : ${video.title}`);
    enqueueVideoDownload({
      id: downloadKey,
      mediaId: video.id,
      title: video.title,
      type: 'movie',
      poster: thumbUrl,
      backdrop: thumbUrl,
      fileName: `${video.title}${suffix}`,
      resolvedStreamUrl: chosen.url,
      streamHeaders: effectiveHeaders,
      candidateUrls: [chosen.url, resolvedStreamUrl, mp4FallbackUrl, embedUrl, video.sourceUrl].filter(Boolean),
      apiBaseUrl: getBaseApiUrl(),
      isVip,
      maxDailyDownloads,
      bypassQuotaOnce: isRewardedBypass,
      onQuotaExceeded: () => setShowProDownloadLimitModal(true),
      onSuccess: () => showToast('✅ Vidéo enregistrée dans Téléchargements / Koda !'),
      onError: (msg) => showToast(`Échec : ${msg}`),
    });
  };

  const handleDownload = async (bypassQuotaOnce?: boolean | React.MouseEvent) => {
    const isRewardedBypass = bypassQuotaOnce === true;
    if (downloadProgress !== null) {
      showToast(`Téléchargement en cours (${downloadProgress}%)...`);
      return;
    }
    const existing = getOfflineDownloadById(downloadKey);
    if (isDownloaded && existing) {
      if (Capacitor.isNativePlatform() && existing.localUri) {
        showToast('Ouverture du fichier téléchargé...');
        await playWithNativeExoPlayer({
          url: existing.localUri,
          title: existing.title,
          startPositionSec: isPornhubSource ? 5 : 0,
        }).catch(() => {});
      } else {
        showToast('Vidéo déjà enregistrée dans Téléchargements / Koda');
      }
      return;
    }
    if (!isVip && !isRewardedBypass) {
      const quota = checkFreeDownloadQuota(
        maxDailyDownloads,
        getActiveDownloads().map((d) => d.id)
      );
      if (!quota.allowed) {
        setShowProDownloadLimitModal(true);
        return;
      }
    }

    pendingRewardedBypassRef.current = isRewardedBypass;
    setShowQualityPickerModal(true);
    setLoadingQualityOptions(true);
    setQualityPickerError(null);
    setQualityOptions([]);

    const sourceTarget = embedUrl || video.sourceUrl;
    const durSec = Math.round(duration || videoRef.current?.duration || 0);
    try {
      const resp = await fetch(
        `${getBaseApiUrl()}/api/adult/download-options?url=${encodeURIComponent(sourceTarget)}${durSec > 0 ? `&duration=${durSec}` : ''}`
      );
      const data = await resp.json();
      if (data?.success && Array.isArray(data.options) && data.options.length > 0) {
        setQualityOptions(data.options);
      } else {
        const fallbackUrl = resolvedStreamUrl || mp4FallbackUrl || sourceTarget;
        if (fallbackUrl) {
          setQualityOptions([
            {
              id: 'auto_best',
              height: 1080,
              label: 'Meilleure qualité disponible',
              badge: 'HD',
              subtitle: 'Flux vidéo haute qualité',
              url: fallbackUrl,
              type: fallbackUrl.includes('.m3u8') ? 'hls' : 'mp4',
              sizeBytes: 0,
              sizeLabel: 'Auto',
              headers: streamHeaders,
            },
          ]);
        } else {
          setQualityPickerError('Aucune résolution téléchargeable trouvée pour cette vidéo.');
        }
      }
    } catch {
      const fallbackUrl = resolvedStreamUrl || mp4FallbackUrl || sourceTarget;
      if (fallbackUrl) {
        setQualityOptions([
          {
            id: 'auto_best',
            height: 1080,
            label: 'Meilleure qualité disponible',
            badge: 'HD',
            subtitle: 'Flux vidéo haute qualité',
            url: fallbackUrl,
            type: fallbackUrl.includes('.m3u8') ? 'hls' : 'mp4',
            sizeBytes: 0,
            sizeLabel: 'Auto',
            headers: streamHeaders,
          },
        ]);
      } else {
        setQualityPickerError('Impossible de charger les résolutions. Vérifiez votre connexion.');
      }
    } finally {
      setLoadingQualityOptions(false);
    }
  };

  const handleFocusComments = () => {
    setShowCommentsPanel((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          commentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          if (currentUser?.username) commentInputRef.current?.focus();
        }, 120);
      }
      return next;
    });
  };

  const handleStartReply = (parentId: string, targetAuthor: string, mentionPrefix?: string) => {
    if (!currentUser?.username) {
      showToast('Inscrivez-vous gratuitement pour répondre');
      onOpenAuth?.('register');
      return;
    }
    setShowCommentsPanel(true);
    setReplyingTo({ id: parentId, author: targetAuthor });
    if (mentionPrefix && !newCommentText.startsWith(mentionPrefix)) {
      setNewCommentText(mentionPrefix);
    }
    setTimeout(() => commentInputRef.current?.focus(), 100);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.username) {
      showToast('Connectez-vous ou inscrivez-vous gratuitement pour commenter');
      onOpenAuth?.('register');
      return;
    }
    const text = newCommentText.trim();
    if (!text || isSubmittingComment) return;
    setIsSubmittingComment(true);
    try {
      const updated = await postRealComment(video.id, {
        author: currentUser.username,
        text,
        rating: replyingTo ? 5 : newCommentRating,
        parentId: replyingTo?.id,
      });
      if (updated && updated.length > 0) {
        setComments(updated);
      }
      setNewCommentText('');
      setReplyingTo(null);
      showToast(replyingTo ? 'Réponse publiée' : 'Commentaire publié');
    } catch {
      showToast('Impossible de publier le commentaire');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleLikeComment = async (commentId: string) => {
    const updated = await likeRealComment(video.id, commentId).catch(() => null);
    if (updated && updated.length > 0) setComments(updated);
  };

  const handleOpenSimilar = (nextVid: AdultVideoItem) => {
    similarPreview.clearPreview();
    recordAdultWatchedId(nextVid.id);
    onSelectVideo(nextVid);
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div ref={topAnchorRef} className="min-h-screen bg-[#0B0D12] text-white pb-24 w-full max-w-6xl mx-auto select-none">
      {/* 1. INLINE RECTANGULAR PLAYER (DEFAULT 16:9 HEIGHT, NO CROP/ZOOM) */}
      <div
        ref={playerContainerRef}
        onClick={handlePlayerSurfaceTap}
        className={`relative w-full bg-black overflow-hidden select-none ${
          isFullscreen
            ? 'fixed inset-0 z-[9999] w-screen h-screen flex items-center justify-center'
            : 'aspect-[16/9] max-h-[360px]'
        }`}
      >
        <video
          ref={videoRef}
          poster={thumbUrl}
          playsInline
          muted={isMuted}
          onLoadedMetadata={() => {
            const vid = videoRef.current;
            if (vid && isPornhubSource && !appliedStartOffsetRef.current) {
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
            if (vid && isPornhubSource && !appliedStartOffsetRef.current) {
              const dur = vid.duration;
              if (Number.isFinite(dur) && dur > 7) {
                if (vid.currentTime < 4.5) {
                  try { vid.currentTime = 5; } catch {}
                }
                appliedStartOffsetRef.current = true;
              }
            }
          }}
          onTimeUpdate={() => {
            const vid = videoRef.current;
            const cur = vid?.currentTime || 0;
            setCurrentTime(cur);
            // Mid-Roll 18+ VAST à 50% de la vidéo (si activé et vidéo >= 2 min)
            const dur = vid?.duration || 0;
            if (
              exoVastUrl &&
              exoAdultConfig?.midRollEnabled &&
              !midRollTriggeredRef.current &&
              !isExoVastActive &&
              Number.isFinite(dur) &&
              dur >= 120 &&
              cur >= dur * 0.5
            ) {
              midRollTriggeredRef.current = true;
              try { vid?.pause(); } catch {}
              setIsPlaying(false);
              setAdultVastPhase('midroll');
              setIsExoVastActive(true);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            // Post-Roll 18+ VAST à la fin de la vidéo (si activé), puis grille de vidéos similaires dans le lecteur
            if (exoVastUrl && exoAdultConfig?.postRollEnabled && !postRollTriggeredRef.current && !isExoVastActive) {
              postRollTriggeredRef.current = true;
              setAdultVastPhase('postroll');
              setIsExoVastActive(true);
            } else {
              setShowEndScreen(true);
            }
          }}
          onDurationChange={() => {
            const vid = videoRef.current;
            const dur = vid?.duration || 0;
            setDuration(dur);
            if (vid && isPornhubSource && !appliedStartOffsetRef.current && Number.isFinite(dur) && dur > 7) {
              if (vid.currentTime < 4.5) {
                try { vid.currentTime = 5; } catch {}
              }
              appliedStartOffsetRef.current = true;
            }
          }}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => {
            setIsBuffering(false);
            setIsUserPaused(false);
            setIsPlaying(true);
            if (adultTrackedRef.current !== video.id) {
              adultTrackedRef.current = video.id;
              trackEvent('adult_play', { mediaId: video.id, title: video.title });
            }
          }}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            if (!usedProxyRef.current && proxyFallbackUrl && proxyFallbackUrl !== resolvedStreamUrl) {
              usedProxyRef.current = true;
              setResolvedStreamUrl(proxyFallbackUrl);
            } else if (mp4FallbackUrl && mp4FallbackUrl !== resolvedStreamUrl) {
              setResolvedStreamUrl(mp4FallbackUrl);
            }
          }}
          className="w-full h-full object-contain bg-black"
        />

        {(isResolving || isBuffering) && !streamError && !isExoVastActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 pointer-events-none gap-2 z-10">
            <Loader2 className="w-9 h-9 animate-spin text-emerald-400" />
            <span className="text-[11px] font-bold text-white/85">
              {isResolving ? 'Chargement vidéo...' : 'Préchargement...'}
            </span>
          </div>
        )}

        {/* Publicité de Pause HilltopAds 18+ (uniquement pour les utilisateurs gratuits / invités ayant mis pause) */}
        {isUserPaused &&
          !isPlaying &&
          !isResolving &&
          !isBuffering &&
          !isExoVastActive &&
          !isVip &&
          adConfig?.enabled &&
          (Boolean(exoAdultConfig?.enabled && (exoVastUrl || exoAdultConfig?.bannerHtml || exoAdultConfig?.bannerZoneId)) ||
            Boolean(adConfig?.pauseBanner?.enabled)) && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 z-40 bg-black/88 backdrop-blur-sm flex flex-col items-center justify-center p-2.5 gap-2"
            >
              <div className="w-full max-w-[330px] flex items-center justify-between px-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-rose-300">
                  Pause • Publicité 18+
                </span>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  aria-label="Fermer et reprendre"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <ExoClickAdultBanner
                adConfig={adConfig}
                isVip={isVip}
                zoneIdOverride={exoAdultPauseZoneId}
                className="!my-0"
                enableVastFallback={false}
                onFillChange={setPauseAdFilled}
              />
              {/* Alternance Pause : Vidéo HilltopAds 18+ <-> Image/Visuel dynamique */}
              {!pauseAdFilled && pauseAdMode === 'image' && adConfig?.pauseBanner?.enabled && adConfig?.pauseBanner?.imageUrl ? (
                <a
                  href={adConfig.pauseBanner.targetUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!adConfig.pauseBanner?.targetUrl) {
                      e.preventDefault();
                      onOpenVip?.();
                    }
                  }}
                  className="relative w-full max-w-[300px] h-[112px] rounded-xl overflow-hidden border border-amber-400/35 bg-black shadow-xl block"
                >
                  <img
                    src={adConfig.pauseBanner.imageUrl}
                    alt={adConfig.pauseBanner.title || 'Sponsor'}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black text-white truncate">
                      {(adConfig.pauseBanner.title || 'Offre Koda').replace(/MovieBox/gi, 'Koda')}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black text-[9.5px] font-black shrink-0">
                      {adConfig.pauseBanner.ctaText || 'Découvrir'}
                    </span>
                  </div>
                </a>
              ) : !pauseAdFilled && pauseVastAd?.mediaUrl ? (
                <div
                  onClick={() => {
                    fireVastBeacons(pauseVastAd.clickTrackings);
                    if (pauseVastAd.clickThroughUrl) {
                      try { window.open(pauseVastAd.clickThroughUrl, '_blank', 'noopener,noreferrer'); } catch {}
                    }
                  }}
                  className="relative w-full max-w-[300px] h-[112px] rounded-xl overflow-hidden border border-rose-500/35 bg-black shadow-xl cursor-pointer group"
                >
                  <video
                    src={pauseVastAd.mediaUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    className="w-full h-full object-cover"
                  />
                  <span className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white/90 text-[8px] font-bold uppercase tracking-wider">
                    AD
                  </span>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-2.5 py-1.5 flex items-center justify-end">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black shadow">
                      Découvrir ↗
                    </span>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                onClick={togglePlayPause}
                className="px-4 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Reprendre la lecture</span>
              </button>
            </div>
          )}

        {streamError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-4 text-center gap-2.5 z-20">
            <AlertCircle className="w-7 h-7 text-rose-400" />
            <p className="text-xs font-bold text-slate-200">{streamError}</p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resolveStream();
              }}
              className="px-4 py-1.5 rounded-full bg-emerald-500 text-black text-xs font-black cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        )}

        {/* Aucune bannière superposée dans le lecteur 18+ : les bannières s'affichent proprement sous le lecteur et entre les similaires */}

        {/* AdultZone 18+ VAST Pre-Roll / Mid-Roll / Post-Roll (max 5s avant Passer) */}
        {isExoVastActive && exoVastUrl && !isVip && adConfig?.enabled && (
          <VastPreRollOverlay
            vastTagUrl={exoVastUrl}
            fallbackVastTagUrl={exoAdultVerticalVastUrl}
            fallbackBannerZoneId={exoAdultBannerZoneId}
            fallbackBannerSize="300x100"
            refererUrl="https://koda-app.site/adult/"
            skipDelaySeconds={exoAdultConfig?.skipDelaySeconds ?? 5}
            badgeLabel="AD"
            onFinish={() => {
              setIsExoVastActive(false);
              if (adultVastPhase === 'postroll') {
                setShowEndScreen(true);
              } else if (videoRef.current) {
                videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
              }
            }}
          />
        )}

        {/* ÉCRAN DE FIN DE VIDÉO : GRILLE 2×2 DE VIDÉOS SIMILAIRES DANS LE LECTEUR */}
        {showEndScreen && !isExoVastActive && similarVideos.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-[35] bg-black/92 backdrop-blur-sm p-2.5 flex flex-col justify-between gap-2 overflow-hidden"
          >
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-white">
                À regarder ensuite
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowEndScreen(false);
                  if (videoRef.current) {
                    videoRef.current.currentTime = isPornhubSource ? 5 : 0;
                    videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
                  }
                }}
                className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Revoir</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 flex-1 min-h-0">
              {similarVideos.slice(0, 4).map((sim) => (
                <button
                  key={sim.id}
                  type="button"
                  onClick={() => handleOpenSimilar(sim)}
                  className="relative rounded-lg overflow-hidden bg-[#141720] border border-white/10 hover:border-emerald-400/60 text-left group cursor-pointer"
                >
                  <ProgressiveImage
                    src={resolveAdultThumbUrl(sim.thumbnail)}
                    alt={sim.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-1.5">
                    <p className="text-[10px] font-bold text-white line-clamp-1">{sim.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* BANDEAU SPONSORISÉ DISCRET (PLEIN ÉCRAN & PAUSE — CONFIGURABLE DEPUIS LE BACK-OFFICE) */}
        {(isFullscreen || isUserPaused) &&
          !isExoVastActive &&
          !showEndScreen &&
          !tickerDismissed &&
          !isVip &&
          adConfig?.enabled &&
          adConfig?.bottomOverlay?.enabled &&
          adConfig?.bottomOverlay?.text && (() => {
            const rawText = adConfig.bottomOverlay.text.replace(/MovieBox/gi, 'Koda').trim();
            const displayText = /^sponsoris/i.test(rawText) ? rawText : `Sponsorisé • ${rawText}`;
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute left-3 sm:left-5 z-[60] pointer-events-auto max-w-[90%] flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-black/90 border border-white/15 shadow-2xl backdrop-blur-md transition-all duration-300 ${
                  showControls ? 'bottom-14' : 'bottom-4'
                }`}
              >
                <Megaphone className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-[11px] sm:text-xs font-semibold text-white/95 truncate">
                  {displayText}
                </span>
                {adConfig.bottomOverlay.linkText && (
                  <a
                    href={adConfig.bottomOverlay.targetUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!adConfig.bottomOverlay?.targetUrl) {
                        e.preventDefault();
                        onOpenVip?.();
                      }
                    }}
                    className="text-[11px] sm:text-xs font-black text-amber-400 hover:text-amber-300 shrink-0 whitespace-nowrap ml-0.5"
                  >
                    {adConfig.bottomOverlay.linkText}
                  </a>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTickerDismissed(true);
                  }}
                  className="p-0.5 text-slate-400 hover:text-white cursor-pointer shrink-0 ml-1"
                  aria-label="Fermer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })()}

        {/* Controls Overlay: visible 3s on Play, fades out, reappears ONLY on tap */}
        <div
          className={`absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/85 via-black/20 to-black/65 transition-opacity duration-200 ${
            showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Top Bar — Style Netflix uniforme */}
          <div className="flex items-center justify-between px-3 pt-2.5 pb-4 bg-gradient-to-b from-black/85 via-black/40 to-transparent">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isFullscreen) {
                  toggleFullscreen();
                } else {
                  onBack();
                }
              }}
              className="flex items-center gap-2 text-white active:scale-95 cursor-pointer min-w-0"
              aria-label="Retour"
            >
              <ArrowLeft className="w-5 h-5 shrink-0 drop-shadow" />
              <span className="text-xs sm:text-sm font-bold text-white truncate max-w-[200px] sm:max-w-[300px] drop-shadow">
                {video.title}
              </span>
            </button>
            {/4k|2160/i.test(String(video.quality || '')) || video.categorySlug === '4k' ? (
              <span className="px-2 py-0.5 rounded bg-amber-400 text-black border border-amber-300 text-[10px] font-black uppercase tracking-wider shrink-0 shadow">
                18+ 4K
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-rose-600/80 border border-rose-400/50 text-[10px] font-black uppercase tracking-wider shrink-0">
                18+ {video.quality || 'HD'}
              </span>
            )}
          </div>

          {/* Center Transport Controls — Style Netflix uniforme */}
          {!(isResolving || isBuffering || (!isPlaying && !isUserPaused)) ? (
            <div className="flex items-center justify-center gap-8 sm:gap-12">
              <button
                type="button"
                onClick={(e) => skipBy(-10, e)}
                className="flex flex-col items-center justify-center w-12 h-12 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-xs text-white active:scale-90 cursor-pointer"
                aria-label="Reculer 10s"
              >
                <RotateCcw className="w-5 h-5" />
                <span className="text-[9px] font-bold leading-none mt-0.5">10</span>
              </button>
              <button
                type="button"
                onClick={togglePlayPause}
                className="w-16 h-16 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shadow-2xl active:scale-90 transition-all cursor-pointer"
                aria-label={isPlaying ? 'Pause' : 'Lecture'}
              >
                {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
              </button>
              <button
                type="button"
                onClick={(e) => skipBy(10, e)}
                className="flex flex-col items-center justify-center w-12 h-12 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-xs text-white active:scale-90 cursor-pointer"
                aria-label="Avancer 10s"
              >
                <RotateCw className="w-5 h-5" />
                <span className="text-[9px] font-bold leading-none mt-0.5">10</span>
              </button>
            </div>
          ) : (
            <div />
          )}

          {/* Bottom Scrubber & Fullscreen — Style Netflix uniforme */}
          <div className="px-3 pt-5 pb-2.5 bg-gradient-to-t from-black/95 via-black/65 to-transparent space-y-1.5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2.5">
              <span className="text-[10.5px] font-mono font-semibold text-white/90 shrink-0 tabular-nums">
                {formatTime(currentTime)}
              </span>
              <div className="relative flex-1 h-4 flex items-center group">
                <div className="w-full h-[3px] group-hover:h-[5px] transition-all rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full bg-[#E50914] rounded-full"
                    style={{ width: `${Math.min(100, (currentTime / Math.max(1, duration || 100)) * 100)}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setCurrentTime(v);
                    if (videoRef.current) videoRef.current.currentTime = v;
                    if (isPlaying) scheduleControlsHide();
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <span className="text-[10.5px] font-mono font-semibold text-white/75 shrink-0 tabular-nums">
                {duration ? `-${formatTime(Math.max(0, duration - currentTime))}` : video.duration || 'HD'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const speeds = [1, 1.25, 1.5, 2];
                  const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
                  setPlaybackRate(next);
                  if (videoRef.current) videoRef.current.playbackRate = next;
                }}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white/90 cursor-pointer active:scale-95 transition-all"
              >
                Vitesse {playbackRate}x
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="p-1 text-white hover:text-white/80 cursor-pointer"
                  aria-label="Son"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="p-1 text-white hover:text-white/80 cursor-pointer"
                  aria-label="Plein écran"
                >
                  {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
        {/* BANNIÈRES GLISSANTES HAUT & BAS 3× PAR VIDÉO (20s, CROIX À 5s, IMAGE+LIEN OU SCRIPT 18+) */}
        <InPlayerOverlayAd
          mediaKey={video.id}
          isAdult={true}
          isVip={isVip}
          adConfig={adConfig}
          currentTime={currentTime}
          duration={duration}
          isPlaying={isPlaying}
          isAdActive={isExoVastActive}
          showControls={showControls}
          onOpenVip={onOpenVip}
        />
      </div>

      {/* 2. BANNIÈRE VIP SOUS LE LECTEUR (SEULE, AU-DESSUS DU TITRE) + TITRE & ACTIONS */}
      <div className="px-3.5 pt-3 space-y-3">
        {!isVip && adConfig?.enabled && adConfig?.pauseBanner?.enabled && (
          <div className="rounded-xl bg-[#111622] border border-amber-400/20 px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-md">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-black uppercase shrink-0">
                  PUB
                </span>
                <p className="text-[11px] font-extrabold text-white truncate">
                  {(adConfig.pauseBanner.title || 'Offre Spéciale Koda VIP').replace(/MovieBox/gi, 'Koda')}
                </p>
              </div>
              {adConfig.pauseBanner.subtitle && (
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  {adConfig.pauseBanner.subtitle.replace(/MovieBox/gi, 'Koda')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenVip?.()}
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-black text-[10px] font-black shrink-0 cursor-pointer"
            >
              {adConfig.pauseBanner.ctaText || 'Découvrir'}
            </button>
          </div>
        )}
        <div>
          <h1 className="text-[15px] font-extrabold text-white leading-snug">{video.title}</h1>
          <div className="flex items-center flex-wrap gap-2 mt-1.5 text-[11px] font-bold text-slate-400">
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
              {video.categoryLabel || 'AdultZone'}
            </span>
            <span className="px-2 py-0.5 rounded bg-white/10 text-amber-300">{video.quality || 'HD'}</span>
            {video.duration && <span>{video.duration}</span>}
          </div>
        </div>

        {/* Action Bar: Favoris / Partager / Télécharger / Commentaire */}
        <div className="flex items-center justify-between gap-1.5 pt-1">
          <button
            type="button"
            onClick={handleToggleFav}
            className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[11px] font-bold border active:scale-95 transition-all cursor-pointer ${
              isFavorite
                ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                : 'bg-[#141a26] text-slate-200 border-white/10 hover:border-white/20'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />
            <span className="truncate">{isFavorite ? 'Favori' : 'Favoris'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl bg-[#141a26] text-slate-200 text-[11px] font-bold border border-white/10 hover:border-white/20 active:scale-95 transition-all cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="truncate">Partager</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[11px] font-bold border active:scale-95 transition-all cursor-pointer ${
              isDownloaded
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                : downloadProgress !== null
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                  : 'bg-[#141a26] text-slate-200 border-white/10 hover:border-white/20'
            }`}
          >
            {downloadProgress !== null ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
            ) : isDownloaded ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="truncate">
              {downloadProgress !== null
                ? `${downloadProgress}%`
                : isDownloaded
                  ? 'Téléchargé'
                  : 'Télécharger'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleFocusComments}
            className={`flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl border active:scale-95 transition-all text-[11px] font-bold cursor-pointer ${
              showCommentsPanel
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                : 'bg-[#141a26] text-slate-200 border-white/10 hover:border-emerald-400/40'
            }`}
            title="Commentaires"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            <span>{totalCommentsCount}</span>
          </button>
        </div>

        {/* PANNEAU COMMENTAIRES : MASQUÉ PAR DÉFAUT, S'OUVRE UNIQUEMENT AU CLIC SUR L'ICÔNE COMMENTAIRES 💬 */}
        {showCommentsPanel && (
          <div ref={commentSectionRef} className="rounded-2xl bg-[#111622] border border-white/10 overflow-hidden">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-xs font-black text-white">
                  Commentaires ({totalCommentsCount})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCommentsPanel(false)}
                className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="Fermer les commentaires"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-3.5 pb-3.5 pt-2.5 space-y-3">
              {/* Auth Gate OR Authenticated Comment Form */}
              {!currentUser?.username ? (
                <div className="p-3.5 rounded-xl bg-gradient-to-br from-[#161e2e] to-[#0f1420] border border-emerald-500/25 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-white">
                        Inscrivez-vous gratuitement pour commenter
                      </h4>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        Connectez-vous ou créez un compte gratuit pour publier un commentaire et répondre aux autres membres.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth?.('register')}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>S'inscrire gratuitement</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth?.('login')}
                      className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Connexion</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitComment} className="p-2.5 rounded-xl bg-black/35 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center text-[10px] font-black shrink-0">
                        {currentUser.username.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-[11px] font-bold text-slate-200 truncate">
                        {currentUser.username}
                      </span>
                    </div>
                    {!replyingTo && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setNewCommentRating(star)}
                            className="p-0.5 cursor-pointer"
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                star <= newCommentRating ? 'text-amber-400 fill-current' : 'text-slate-600'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {replyingTo && (
                    <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-300">
                      <span className="flex items-center gap-1.5 truncate">
                        <CornerDownRight className="w-3 h-3 shrink-0" />
                        <span>
                          Réponse à <strong>@{replyingTo.author}</strong>
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(null)}
                        className="text-slate-300 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      ref={commentInputRef}
                      type="text"
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder={replyingTo ? `Répondre à @${replyingTo.author}...` : 'Écrire un commentaire...'}
                      className="flex-1 bg-[#0b0f18] border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingComment || !newCommentText.trim()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {/* Comments & Nested Replies List */}
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
                {comments.length === 0 ? (
                  <p className="text-center py-4 text-xs text-slate-400">
                    Aucun commentaire pour le moment. Soyez le premier à donner votre avis !
                  </p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-[#0b0f18] border border-white/5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-[10px] font-black shrink-0">
                            {(c.author || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-xs font-bold text-white truncate">{c.author}</h5>
                            <span className="text-[9.5px] text-slate-500">
                              {new Date(c.createdAt).toLocaleDateString('fr-FR')}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center text-amber-400 shrink-0">
                          {Array.from({ length: c.rating || 5 }).map((_, i) => (
                            <Star key={i} className="w-2.5 h-2.5 fill-current" />
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed break-words">{c.text}</p>
                      <div className="flex items-center justify-between pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleStartReply(c.id, c.author)}
                          className="flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-emerald-400 cursor-pointer"
                        >
                          <CornerDownRight className="w-3 h-3" />
                          <span>Répondre</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLikeComment(c.id)}
                          className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-emerald-400 cursor-pointer"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>{c.likes || 0}</span>
                        </button>
                      </div>

                      {/* Threaded Replies */}
                      {Array.isArray(c.replies) && c.replies.length > 0 && (
                        <div className="mt-2 pl-3 ml-2 border-l-2 border-emerald-500/25 space-y-2">
                          {c.replies.map((rep) => (
                            <div key={rep.id} className="p-2.5 rounded-lg bg-white/[0.03] border border-white/5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center text-[9px] font-black shrink-0">
                                    {(rep.author || 'U').charAt(0).toUpperCase()}
                                  </div>
                                  <span className="text-[11px] font-bold text-white truncate">{rep.author}</span>
                                  <span className="text-[9px] text-slate-500 shrink-0">
                                    {new Date(rep.createdAt).toLocaleDateString('fr-FR')}
                                  </span>
                                </div>
                              </div>
                              <p className="text-[11.5px] text-slate-300 leading-relaxed break-words">{rep.text}</p>
                              <div className="flex items-center justify-between pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleStartReply(c.id, rep.author, `@${rep.author} `)}
                                  className="flex items-center gap-1 text-[10.5px] font-bold text-slate-400 hover:text-emerald-400 cursor-pointer"
                                >
                                  <CornerDownRight className="w-2.5 h-2.5" />
                                  <span>Répondre</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLikeComment(rep.id)}
                                  className="flex items-center gap-1 text-[10.5px] font-semibold text-slate-400 hover:text-emerald-400 cursor-pointer"
                                >
                                  <ThumbsUp className="w-2.5 h-2.5" />
                                  <span>{rep.likes || 0}</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Inline Download Progress Indicator */}
        {downloadProgress !== null && (
          <div className="p-2.5 rounded-xl bg-[#141a26] border border-amber-400/30 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-amber-300">Téléchargement en cours... ({downloadProgress}%)</span>
              <button
                type="button"
                onClick={() => cancelActiveDownload(downloadKey)}
                className="text-rose-400 hover:text-rose-300 text-[10px] font-black cursor-pointer"
              >
                Annuler
              </button>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.max(4, downloadProgress)}%` }}
              />
            </div>
          </div>
        )}

        {/* 3. SIMILAR VIDEOS SECTION (2D 2-COLUMN GRID, >= 9 DIVERSIFIED RECOMMENDATIONS) */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-white">
              Vidéos similaires ({similarVideos.length})
            </h2>
            <span className="text-[10px] font-semibold text-slate-400">
              Multi-catégories
            </span>
          </div>

          {loadingSimilar ? (
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-[16/10] rounded-xl bg-[#141720] animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <div onTouchMove={similarPreview.handleGridTouchMove} className="grid grid-cols-2 gap-3">
                {similarVideos.slice(0, 4).map((sim, idx) => (
                  <AdultPreviewCard
                    key={sim.id}
                    video={sim}
                    index={idx}
                    isActiveCard={similarPreview.activePreviewId === sim.id}
                    previewData={similarPreview.activePreviewData}
                    isPreviewPlaying={similarPreview.previewPlayingId === sim.id}
                    registerCardRef={similarPreview.registerCardRef}
                    onActivate={similarPreview.activateCard}
                    onDeactivate={similarPreview.deactivateCard}
                    onPreviewPlaying={similarPreview.handlePreviewPlaying}
                    onPreviewError={similarPreview.handlePreviewError}
                    onClick={handleOpenSimilar}
                    showCategoryBadge
                  />
                ))}
              </div>

              {/* Bannière HilltopAds 18+ placée après la 2e ligne de vidéos similaires (séparée de la pub VIP) */}
              {similarVideos.length > 4 && <ExoClickAdultBanner adConfig={adConfig} isVip={isVip} />}

              {similarVideos.length > 4 && (
                <div onTouchMove={similarPreview.handleGridTouchMove} className="grid grid-cols-2 gap-3">
                  {similarVideos.slice(4, 8).map((sim, idx) => (
                    <AdultPreviewCard
                      key={sim.id}
                      video={sim}
                      index={idx + 4}
                      isActiveCard={similarPreview.activePreviewId === sim.id}
                      previewData={similarPreview.activePreviewData}
                      isPreviewPlaying={similarPreview.previewPlayingId === sim.id}
                      registerCardRef={similarPreview.registerCardRef}
                      onActivate={similarPreview.activateCard}
                      onDeactivate={similarPreview.deactivateCard}
                      onPreviewPlaying={similarPreview.handlePreviewPlaying}
                      onPreviewError={similarPreview.handlePreviewError}
                      onClick={handleOpenSimilar}
                      showCategoryBadge
                    />
                  ))}
                </div>
              )}

              {/* Bannière stratégique HilltopAds 18+ après la 4e rangée (séparée de la pub VIP, 0px si vide) */}
              {similarVideos.length > 8 && <ExoClickAdultBanner adConfig={adConfig} isVip={isVip} />}

              {similarVideos.length > 8 && (
                <div onTouchMove={similarPreview.handleGridTouchMove} className="grid grid-cols-2 gap-3">
                  {similarVideos.slice(8).map((sim, idx) => (
                    <AdultPreviewCard
                      key={sim.id}
                      video={sim}
                      index={idx + 8}
                      isActiveCard={similarPreview.activePreviewId === sim.id}
                      previewData={similarPreview.activePreviewData}
                      isPreviewPlaying={similarPreview.previewPlayingId === sim.id}
                      registerCardRef={similarPreview.registerCardRef}
                      onActivate={similarPreview.activateCard}
                      onDeactivate={similarPreview.deactivateCard}
                      onPreviewPlaying={similarPreview.handlePreviewPlaying}
                      onPreviewError={similarPreview.handlePreviewError}
                      onClick={handleOpenSimilar}
                      showCategoryBadge
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Bannière stratégique 18+ en bas des vidéos similaires (0px si non configurée ou VIP) */}
        <ExoClickAdultBanner adConfig={adConfig} isVip={isVip} />
      </div>

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-full bg-emerald-500 text-black text-xs font-black shadow-xl">
          {toastMsg}
        </div>
      )}

      {/* Modal Choix de la Résolution & Taille pour le Téléchargement Adulte */}
      {showQualityPickerModal && (
        <div
          onClick={() => setShowQualityPickerModal(false)}
          className="fixed inset-0 z-[140] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-2xl bg-[#131722] border border-white/15 p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/35 text-rose-400 flex items-center justify-center shrink-0">
                  <Download className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white truncate">Choisir la qualité</h3>
                  <p className="text-[10.5px] text-slate-400 truncate">Sélectionnez la résolution à télécharger</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQualityPickerModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingQualityOptions ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2.5 text-center">
                <Loader2 className="w-7 h-7 text-rose-400 animate-spin" />
                <p className="text-xs font-semibold text-slate-300">Analyse des résolutions et tailles...</p>
              </div>
            ) : qualityPickerError ? (
              <div className="py-5 text-center space-y-3">
                <p className="text-xs text-rose-300 font-semibold">{qualityPickerError}</p>
                <button
                  type="button"
                  onClick={() => setShowQualityPickerModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-0.5">
                {qualityOptions.map((opt) => {
                  const badgeStyle =
                    opt.height >= 2160
                      ? 'bg-amber-400 text-black'
                      : opt.height >= 1080
                        ? 'bg-rose-500 text-white'
                        : opt.height >= 720
                          ? 'bg-cyan-500 text-black'
                          : 'bg-slate-600 text-white';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setShowQualityPickerModal(false);
                        startDownloadWithQuality(opt, pendingRewardedBypassRef.current);
                      }}
                      className="w-full p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-rose-400/40 flex items-center justify-between gap-3 text-left active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`px-2 py-1 rounded-lg text-[10px] font-black tracking-wider shrink-0 ${badgeStyle}`}>
                          {opt.badge}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-white truncate">{opt.label}</p>
                          <p className="text-[10px] text-slate-400 truncate">{opt.subtitle}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-black text-emerald-300">{opt.sizeLabel}</p>
                        <p className="text-[9px] font-bold uppercase text-slate-500">
                          {opt.type === 'mp4' ? 'MP4' : 'HD Stream'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Alerte Limite Quotidienne Gratuite (2/jour + max 3 bonus pub/jour) */}
      {showProDownloadLimitModal && (() => {
        const rewardedQuota = checkRewardedDownloadQuota(3);
        const canWatchRewarded = rewardedQuota.allowed;
        return (
          <div className="fixed inset-0 z-[135] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
            <div className="w-full max-w-[345px] rounded-2xl bg-[#141722] border border-amber-400/35 p-5 space-y-4 text-center shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center mx-auto">
                <Crown className="w-6 h-6 fill-current" />
              </div>
              <h3 className="text-base font-black text-white leading-snug">
                {canWatchRewarded
                  ? `Quota quotidien atteint (${maxDailyDownloads}/${maxDailyDownloads})`
                  : 'Quota maximum du jour atteint'}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {canWatchRewarded
                  ? `Vous avez utilisé vos ${maxDailyDownloads} téléchargements gratuits du jour. Regardez une courte publicité pour débloquer ce téléchargement (${rewardedQuota.remaining}/${rewardedQuota.limit} bonus restant${rewardedQuota.remaining > 1 ? 's' : ''} aujourd’hui), ou passez VIP illimité.`
                  : `Vous avez utilisé tous vos téléchargements gratuits et bonus pub d’aujourd’hui. Revenez demain ou passez en mode Koda VIP pour des téléchargements illimités sans publicité !`}
              </p>
              <div className="space-y-2.5 pt-1">
                {canWatchRewarded && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowProDownloadLimitModal(false);
                      videoRef.current?.pause();
                      setShowRewardedDownloadAd(true);
                    }}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-black text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-lg shadow-emerald-500/25"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Regarder une pub (+1 téléch. • {rewardedQuota.remaining}/{rewardedQuota.limit})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowProDownloadLimitModal(false);
                    if (!currentUser?.username && !commercializationEnabled && onOpenAuth) {
                      onOpenAuth('register');
                    } else {
                      onOpenVip?.();
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-black text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  <Crown className="w-4 h-4 fill-current" />
                  <span>
                    {!currentUser?.username && !commercializationEnabled
                      ? 'Créer un compte gratuit (VIP illimité)'
                      : 'Passer à Koda Pro VIP'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProDownloadLimitModal(false)}
                  className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-bold cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Publicité Vidéo Récompensée Plein Écran (+1 téléchargement après visionnage 100% vérifié + secours Afrique 300x250 Adult) */}
      {showRewardedDownloadAd && (
        <RewardedVastOverlay
          vastTagUrl={exoAdultVerticalVastUrl}
          fallbackVastTagUrl={exoVastUrl || 'https://s.magsrv.com/v1/vast.php?idz=6154662'}
          fallbackBannerZoneId={exoAdultPauseZoneId}
          fallbackBannerSeconds={10}
          refererUrl="https://koda-app.site/adult/"
          rewardLabel="+1 téléchargement débloqué !"
          onRewardGranted={() => {
            setShowRewardedDownloadAd(false);
            recordDailyRewardedDownload(downloadKey);
            showToast('🎁 Publicité validée ! Téléchargement débloqué.');
            void handleDownload(true);
          }}
          onClose={() => {
            setShowRewardedDownloadAd(false);
            showToast('Patientez jusqu’à la fin de la publicité pour débloquer le téléchargement.');
          }}
        />
      )}

      {/* Modal Compte gratuit requis pour télécharger */}
      {showDownloadAuthModal && (
        <div className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-[330px] rounded-2xl bg-[#141722] border border-emerald-400/30 p-5 space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center mx-auto">
              <Download className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white leading-snug">
              {!commercializationEnabled
                ? 'Créez un compte gratuit pour devenir VIP'
                : 'Créez un compte pour télécharger vos vidéos'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {!commercializationEnabled
                ? 'Inscrivez-vous gratuitement en 10 secondes pour passer en mode Koda PRO VIP : téléchargements illimités, 0 % publicité et qualité 4K !'
                : "L'inscription est gratuite et rapide. Créez votre compte pour sauvegarder vos vidéos et les regarder hors connexion."}
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowDownloadAuthModal(false);
                  onOpenAuth?.('register');
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-black text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{!commercializationEnabled ? 'Créer un compte & Devenir VIP' : 'Créer un compte gratuitement'}</span>
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDownloadAuthModal(false);
                    onOpenAuth?.('login');
                  }}
                  className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Se connecter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDownloadAuthModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-bold cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRO Upgrade Modal (only shown when adultProConfig.proOnly is enabled) */}
      {showProUpgradeModal && (
        <div className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-[330px] rounded-2xl bg-[#141722] border border-amber-400/30 p-5 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white">
              {adultProConfig?.proTitle || 'Passez à Koda PRO'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {adultProConfig?.proMessage ||
                'Vous avez atteint la limite de vidéos gratuites. Passez à Koda PRO pour profiter d’un accès illimité.'}
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowProUpgradeModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowProUpgradeModal(false);
                  onOpenVip?.();
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-black text-xs font-black cursor-pointer"
              >
                Passer PRO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
