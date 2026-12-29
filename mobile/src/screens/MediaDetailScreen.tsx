import React, { useState, useEffect, useRef, useMemo } from 'react';
import Hls from 'hls.js';
import { Capacitor } from '@capacitor/core';
import { AdBannerSlot } from '../components/AdBannerSlot';
import { InPlayerOverlayAd } from '../components/InPlayerOverlayAd';
import { CastModal } from '../components/CastModal';
import { VastPreRollOverlay } from '../components/VastPreRollOverlay';
import { RewardedVastOverlay } from '../components/RewardedVastOverlay';
import {
  canTriggerAdCooldown,
  markAdTriggered,
  triggerMonetagSmartLinkIfEligible,
  resolveVastAd,
  fireVastBeacons,
  ParsedVastAd,
} from '../services/vastPlayer';
import { MediaItem, Episode, AdConfig } from '../types';
import {
  getBaseApiUrl,
  fetchMediaById,
  fetchRealComments,
  postRealComment,
  likeRealComment,
  RealComment,
} from '../services/api';
import { trackEvent } from '../services/analytics';
import { setNativeOrientation } from '../services/otaUpdate';
import { getUserSettings, resolveMaxHlsHeightCap, subscribeUserSettings } from '../services/userSettings';
import { extractStreamLocally } from '../services/nativeStreamExtractor';
import {
  registerNativeStreamHeaders,
  clearNativeStreamHeaders,
  playWithNativeExoPlayer,
} from '../services/nativeVideoPlayer';
import {
  buildDownloadKey,
  getOfflineDownloadById,
  checkFreeDownloadQuota,
  checkRewardedDownloadQuota,
  recordDailyRewardedDownload,
} from '../services/downloadsDb';
import {
  subscribeActiveDownloads,
  enqueueVideoDownload,
  enqueueSeasonDownload,
  getActiveDownloads,
} from '../services/videoDownloader';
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
  SkipForward,
  Loader2,
  Cast,
  UserPlus,
  LogIn,
  CornerDownRight,
  Megaphone,
  Crown,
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
  commercializationEnabled?: boolean;
  maxDailyDownloads?: number;
  onOpenVip?: () => void;
  onOpenDownloads?: () => void;
  adConfig?: AdConfig;
  autoPlay?: boolean;
  currentUsername?: string;
  onOpenAuth?: (mode: 'login' | 'register') => void;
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
  commercializationEnabled = false,
  maxDailyDownloads = 2,
  onOpenVip,
  onOpenDownloads,
  adConfig,
  autoPlay = false,
  currentUsername,
  onOpenAuth,
}) => {
  // Video Player Refs
  const topAnchorRef = useRef<HTMLDivElement>(null);
  const commentsTabRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  // Hydrated media (ensures full seasons/episodes even when catalog loaded via ?lite=1)
  const [hydratedMedia, setHydratedMedia] = useState<MediaItem>(media);
  const [hydratedForId, setHydratedForId] = useState<string | null>(null);
  const activeMedia = hydratedMedia.id === media.id ? hydratedMedia : media;
  const isHydrated = hydratedForId === media.id;
  const resolvedStreamUrlRef = useRef<string | null>(null);
  const [resolveAttempt, setResolveAttempt] = useState<number>(0);

  // Playback State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [isUserPaused, setIsUserPaused] = useState<boolean>(false);
  const isUserPausedRef = useRef<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Server & Stream Resolution
  const candidateUrlsRef = useRef<string[]>([]);
  const currentCandidateIdxRef = useRef<number>(0);
  const triedNativeExoRef = useRef<boolean>(false);
  const [resolvedStreamUrl, setResolvedStreamUrl] = useState<string | null>(null);
  const [proDownloadModal, setProDownloadModal] = useState<'daily_limit' | 'full_season' | null>(null);
  const [showRewardedDownloadAd, setShowRewardedDownloadAd] = useState<boolean>(false);
  const [embedFallbackUrl, setEmbedFallbackUrl] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [streamHeaders, setStreamHeaders] = useState<Record<string, string> | undefined>(undefined);
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(false);
  const [selectedLanguage, setSelectedLanguage] = useState<'VF' | 'VOSTFR'>(() =>
    getUserSettings().language === 'en' ? 'VOSTFR' : 'VF'
  );
  const [showLanguageMenu, setShowLanguageMenu] = useState<boolean>(false);
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState<number>(
    media.seasons?.[0]?.seasonNumber || 1
  );
  const [showSeasonMenu, setShowSeasonMenu] = useState<boolean>(false);
  const [selectedEpisode, setSelectedEpisode] = useState<Episode | undefined>(
    media.seasons?.[0]?.episodes?.[0]
  );
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [isDownloaded, setIsDownloaded] = useState<boolean>(false);

  const activeDownloadKey = buildDownloadKey(
    media.id,
    media.type === 'series' ? selectedSeasonNumber : undefined,
    media.type === 'series' ? selectedEpisode?.episodeNumber : undefined
  );

  useEffect(() => {
    setIsDownloaded(Boolean(getOfflineDownloadById(activeDownloadKey)));
    return subscribeActiveDownloads((list) => {
      const found = list.find((item) => item.id === activeDownloadKey);
      setDownloadProgress(found ? found.progress : null);
      setIsDownloaded(Boolean(getOfflineDownloadById(activeDownloadKey)));
    });
  }, [activeDownloadKey]);

  const scrollToPlayerTop = () => {
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      let el: HTMLElement | null = topAnchorRef.current?.parentElement || null;
      while (el) {
        if (el.scrollTop > 0) el.scrollTop = 0;
        el = el.parentElement;
      }
      topAnchorRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
    } catch {}
  };

  // Reset player paused on poster thumbnail & scroll to top when switching media
  useEffect(() => {
    setHydratedMedia(media);
    scrollToPlayerTop();
    setSelectedLanguage(getUserSettings().language === 'en' ? 'VOSTFR' : 'VF');
    setHasStarted(Boolean(autoPlay));
    setIsPlaying(false);
    setIsUserPaused(false);
    isUserPausedRef.current = false;
    setShowEndScreen(false);
    setNextEpCountdown(null);
    setTickerDismissed(false);
    setPauseVastAd(null);
    pauseVastImpRef.current = '';
    hilltopMidRollDoneRef.current = false;
    hilltopPostRollDoneRef.current = false;
    setIsBuffering(Boolean(autoPlay));
    setShowControls(true);
    setStreamError(null);
    setResolvedStreamUrl(null);
    setShowSeasonMenu(false);

    // Déclenchement automatique du Pré-Roll VAST (HilltopAds) quand la vidéo démarre en autoPlay depuis la fiche de transition !
    const maxAds = adConfig?.maxAdsPerVideo ?? -1;
    const canShowAutoAd =
      Boolean(autoPlay) &&
      !isVip &&
      Boolean(adConfig?.enabled) &&
      maxAds !== 0;
    const hilltop = adConfig?.proStrategy?.hilltopAds;
    const hilltopVastUrl =
      hilltop?.enabled && hilltop?.vastEnabled !== false && hilltop?.vastTagUrl?.trim()
        ? hilltop.vastTagUrl.trim()
        : (adConfig?.preRoll as any)?.vastTagUrl?.trim() || '';
    const hilltopFreqMin = Number(hilltop?.frequencyMinutes ?? 0);

    if (canShowAutoAd && hilltopVastUrl && canTriggerAdCooldown('hilltop_vast', hilltopFreqMin)) {
      adsShownCountRef.current = 1;
      markAdTriggered('hilltop_vast');
      setActiveVastUrl(hilltopVastUrl);
      setIsAdActive(true);
      setCurrentAdType('preroll');
    } else if (canShowAutoAd && adConfig?.preRoll?.enabled) {
      adsShownCountRef.current = 1;
      setActiveVastUrl(null);
      setIsAdActive(true);
      setCurrentAdType('preroll');
      setAdCountdown(Math.min(5, Math.max(1, Number(adConfig.preRoll.skipDelaySeconds || 5))));
      setCanSkipAd(false);
    } else {
      setActiveVastUrl(null);
      setIsAdActive(false);
      if (canShowAutoAd) {
        triggerMonetagSmartLinkIfEligible(adConfig, isVip);
      }
    }
    const firstSeasonNum = media.seasons?.[0]?.seasonNumber || 1;
    setSelectedSeasonNumber(firstSeasonNum);
    setSelectedEpisode(media.seasons?.[0]?.episodes?.[0]);

    // Always fetch full details (local/lite catalog copies may miss backup servers like ansembed/fsvid/lplaygo)
    setHydratedForId(null);
    let cancelled = false;
    const hydrateTimeout = setTimeout(() => {
      if (!cancelled) setHydratedForId(media.id);
    }, 6000);
    fetchMediaById(media.id)
      .then((full) => {
        if (cancelled) return;
        if (full) {
          setHydratedMedia(full);
          if (full.seasons && full.seasons.length > 0) {
            setSelectedSeasonNumber((prevSeasonNum) => {
              const matchedSeason =
                full.seasons?.find((s) => (s.seasonNumber || 1) === prevSeasonNum) || full.seasons![0];
              setSelectedEpisode((prevEp) => {
                const epNum = prevEp?.episodeNumber || 1;
                return (
                  matchedSeason.episodes?.find((e) => (e.episodeNumber || 1) === epNum) ||
                  matchedSeason.episodes?.[0]
                );
              });
              return matchedSeason.seasonNumber || 1;
            });
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(hydrateTimeout);
        if (!cancelled) setHydratedForId(media.id);
      });
    return () => {
      cancelled = true;
      clearTimeout(hydrateTimeout);
    };
  }, [media.id]);

  // UI Tabs & Modals
  const [activeTab, setActiveTab] = useState<'pour-vous' | 'commentaires'>('pour-vous');
  const [showInfoModal, setShowInfoModal] = useState<boolean>(false);
  const [isCastModalOpen, setIsCastModalOpen] = useState<boolean>(false);
  const [showDownloadAuthModal, setShowDownloadAuthModal] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // YouTube-Style Ad States (Pre-Roll, Mid-Roll, Pause Banner)
  const [isAdActive, setIsAdActive] = useState<boolean>(false);
  const [activeVastUrl, setActiveVastUrl] = useState<string | null>(null);
  const [currentAdType, setCurrentAdType] = useState<'preroll' | 'midroll' | 'postroll'>('preroll');
  const [showEndScreen, setShowEndScreen] = useState<boolean>(false);
  const [nextEpCountdown, setNextEpCountdown] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [tickerDismissed, setTickerDismissed] = useState<boolean>(false);
  const [showTopOverlayAd, setShowTopOverlayAd] = useState<boolean>(false);

  // Netflix-style Next Episode resolver (same season E+1, or next season S+1 E1)
  const nextEpisodeTarget = useMemo(() => {
    const seasons = hydratedMedia.seasons || [];
    if (seasons.length === 0 || !selectedEpisode) return null;
    const sortedSeasons = [...seasons].sort((a, b) => (a.seasonNumber || 0) - (b.seasonNumber || 0));
    const curSIdx = sortedSeasons.findIndex((s) => (s.seasonNumber || 1) === selectedSeasonNumber);
    if (curSIdx === -1) return null;
    const curEps = [...(sortedSeasons[curSIdx].episodes || [])].sort(
      (a, b) => (a.episodeNumber || 0) - (b.episodeNumber || 0)
    );
    const curEIdx = curEps.findIndex((e) => (e.episodeNumber || 1) === (selectedEpisode.episodeNumber || 1));
    if (curEIdx >= 0 && curEIdx + 1 < curEps.length) {
      return { seasonNumber: sortedSeasons[curSIdx].seasonNumber || 1, episode: curEps[curEIdx + 1] };
    }
    if (curSIdx + 1 < sortedSeasons.length) {
      const nextSeason = sortedSeasons[curSIdx + 1];
      const nextEps = [...(nextSeason.episodes || [])].sort(
        (a, b) => (a.episodeNumber || 0) - (b.episodeNumber || 0)
      );
      if (nextEps.length > 0) {
        return { seasonNumber: nextSeason.seasonNumber || curSIdx + 2, episode: nextEps[0] };
      }
    }
    return null;
  }, [hydratedMedia.seasons, selectedSeasonNumber, selectedEpisode]);

  const playNextEpisodeNow = () => {
    if (!nextEpisodeTarget) return;
    setNextEpCountdown(null);
    setShowEndScreen(false);
    setStreamError(null);
    setResolvedStreamUrl(null);
    setSelectedSeasonNumber(nextEpisodeTarget.seasonNumber);
    setSelectedEpisode(nextEpisodeTarget.episode);
    setHasStarted(true);
    setIsBuffering(true);
    setIsPlaying(false);
    setIsUserPaused(false);
    isUserPausedRef.current = false;
  };

  useEffect(() => {
    if (nextEpCountdown === null) return;
    if (nextEpCountdown <= 0) {
      playNextEpisodeNow();
      return;
    }
    const t = setTimeout(() => setNextEpCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [nextEpCountdown, nextEpisodeTarget]);

  // Overlay publicitaire discret en haut du lecteur pendant la lecture (sans jamais couper la vidéo)
  // Désactivé par défaut tant que non activé dans le Back-Office ; masqué pour les VIP/PRO
  useEffect(() => {
    const cfg = adConfig?.topOverlay;
    if (isVip || !adConfig?.enabled || !cfg?.enabled || (!cfg.text && !cfg.imageUrl) || !hasStarted || isAdActive) {
      setShowTopOverlayAd(false);
      return;
    }
    const durationMs = Math.max(4, Math.min(30, Number(cfg.durationSeconds || 12))) * 1000;
    const intervalMs = Math.max(1, Math.min(60, Number(cfg.intervalMinutes || 8))) * 60 * 1000;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerBanner = () => {
      setShowTopOverlayAd(true);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setShowTopOverlayAd(false), durationMs);
    };

    const initialTimer = setTimeout(triggerBanner, 25000);
    const repeatTimer = setInterval(triggerBanner, intervalMs);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(repeatTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [isVip, adConfig?.enabled, adConfig?.topOverlay?.enabled, adConfig?.topOverlay?.text, adConfig?.topOverlay?.imageUrl, adConfig?.topOverlay?.intervalMinutes, adConfig?.topOverlay?.durationSeconds, hasStarted, isAdActive, media.id]);
  const [pauseVastAd, setPauseVastAd] = useState<ParsedVastAd | null>(null);
  const [pauseAdMode, setPauseAdMode] = useState<'video' | 'image'>('video');
  const pauseCountRef = useRef<number>(0);
  const pauseVastImpRef = useRef<string>('');
  const hilltopMidRollDoneRef = useRef<boolean>(false);
  const hilltopPostRollDoneRef = useRef<boolean>(false);
  const [adCountdown, setAdCountdown] = useState<number>(5);
  const [canSkipAd, setCanSkipAd] = useState<boolean>(false);
  const [showPauseBanner, setShowPauseBanner] = useState<boolean>(false);
  const [showUpcomingAdWarning, setShowUpcomingAdWarning] = useState<boolean>(false);
  const [consumedMidRolls, setConsumedMidRolls] = useState<Set<number>>(new Set());
  const adsShownCountRef = useRef<number>(0);

  useEffect(() => {
    setConsumedMidRolls(new Set());
  }, [media.id, selectedEpisode?.id]);

  // Real Database Comments State (with replies)
  const [comments, setComments] = useState<RealComment[]>([]);
  const [newCommentText, setNewCommentText] = useState<string>('');
  const [newCommentRating, setNewCommentRating] = useState<number>(5);
  const [replyingTo, setReplyingTo] = useState<{ id: string; author: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchRealComments(media.id).then((list) => {
      if (!cancelled) setComments(list);
    });
    return () => {
      cancelled = true;
    };
  }, [media.id]);

  const availableSeasons = Array.isArray(activeMedia.seasons)
    ? [...activeMedia.seasons]
        .filter((s) => s && Array.isArray(s.episodes) && s.episodes.length > 0)
        .sort((a, b) => (a.seasonNumber || 1) - (b.seasonNumber || 1))
    : [];
  const activeSeason =
    availableSeasons.find((s) => (s.seasonNumber || 1) === selectedSeasonNumber) ||
    availableSeasons[0];
  const rawEpisodes = activeSeason?.episodes || [];
  const totalSeasonEpisodes = availableSeasons.reduce((sum, s) => sum + (s.episodes?.length || 0), 0);
  const isDramaShort = activeMedia.category === 'drama-short' || activeMedia.isShortDrama || activeMedia.type === ('short-drama' as any);
  const hasMultiEpisodes = availableSeasons.length > 1 || totalSeasonEpisodes > 1 || (activeMedia.episodesCount || 0) > 1;
  const hasMovieRuntime = /^\s*(\d+\s*h\s*\d*|\d{2,3}\s*min)/i.test(String(activeMedia.duration || ''));
  const isExplicitMovie =
    !isDramaShort &&
    (/\b(film|movie|le\s*film)\b/i.test(activeMedia.title || '') ||
      activeMedia.category === 'movie' ||
      (activeMedia.type === 'movie' && !hasMultiEpisodes) ||
      (totalSeasonEpisodes <= 1 && hasMovieRuntime && activeMedia.type !== 'series'));
  const isSeries =
    !isExplicitMovie &&
    (isDramaShort || activeMedia.type === 'series' || hasMultiEpisodes);
  const hasEpisodes = isSeries;
  const totalEpCount = Math.max(rawEpisodes.length, availableSeasons.length === 0 ? (activeMedia.episodesCount || (isDramaShort ? 75 : 12)) : 0);
  const displayEpisodes: Episode[] = rawEpisodes.length > 0
    ? rawEpisodes
    : Array.from({ length: totalEpCount }, (_, i) => ({
        id: `ep-${activeMedia.id}-${i + 1}`,
        episodeNumber: i + 1,
        title: `Épisode ${i + 1}`,
        duration: '1:35',
        thumbnail: activeMedia.poster,
        synopsis: `Épisode ${i + 1} de ${activeMedia.title}.`,
        isFree: true,
        // Ne jamais copier les serveurs de l'épisode 1 (media.servers) dans les épisodes suivants !
        directVideoUrl: i === 0 ? media.directVideoUrl : undefined,
        servers: i === 0 ? (media.servers || []) : []
      }));
  const episodes = displayEpisodes;

  // Calibration stricte des langues (VF vs VOSTFR) et comptage exact des épisodes par langue
  const detectServerLangGlobal = (srv: any): 'VF' | 'VOSTFR' => {
    const explicitLang = String(srv?.language || '').toUpperCase().trim();
    const nameStr = String(srv?.name || '').toUpperCase();
    const urlStr = String(srv?.directUrl || srv?.embedUrl || '').toLowerCase();
    if (
      explicitLang === 'VOSTFR' ||
      explicitLang === 'VOST' ||
      explicitLang === 'VO' ||
      nameStr.includes('VOST') ||
      /\bVO\b/.test(nameStr) ||
      /\/vostfr\b|vostfr/i.test(urlStr)
    ) {
      return 'VOSTFR';
    }
    return 'VF';
  };

  const episodeHasLanguage = (ep: Episode, lang: 'VF' | 'VOSTFR'): boolean => {
    const srvs: any[] = [
      ...(ep.servers || []),
      ...(ep.directVideoUrl ? [{ directUrl: ep.directVideoUrl, name: /vostfr/i.test(ep.directVideoUrl) ? 'VOSTFR' : 'VF' }] : []),
      ...(ep.embedUrl ? [{ embedUrl: ep.embedUrl, name: /vostfr/i.test(ep.embedUrl) ? 'VOSTFR' : 'VF' }] : []),
    ].filter((s) => {
      const u = s?.directUrl || s?.embedUrl;
      return typeof u === 'string' && u.startsWith('http');
    });
    if (srvs.length === 0) return false;
    return srvs.some((s) => detectServerLangGlobal(s) === lang);
  };

  const vfSeasonEpisodes = rawEpisodes.length > 0 ? rawEpisodes.filter((ep) => episodeHasLanguage(ep, 'VF')) : [];
  const vostfrSeasonEpisodes = rawEpisodes.length > 0 ? rawEpisodes.filter((ep) => episodeHasLanguage(ep, 'VOSTFR')) : [];

  const movieAllServers: any[] = [
    ...(activeMedia.servers || []),
    ...(activeMedia.directVideoUrl ? [{ directUrl: activeMedia.directVideoUrl, name: /vostfr/i.test(activeMedia.directVideoUrl) ? 'VOSTFR' : 'VF' }] : []),
  ].filter((s: any) => {
    const u = s?.directUrl || s?.embedUrl;
    return typeof u === 'string' && u.startsWith('http');
  });

  const hasVfAvailable = hasEpisodes
    ? (rawEpisodes.length > 0 ? vfSeasonEpisodes.length > 0 : true)
    : movieAllServers.some((s) => detectServerLangGlobal(s) === 'VF');
  const hasVostfrAvailable = hasEpisodes
    ? (rawEpisodes.length > 0 ? vostfrSeasonEpisodes.length > 0 : false)
    : movieAllServers.some((s) => detectServerLangGlobal(s) === 'VOSTFR');

  // Liste calibrée des épisodes pour la langue sélectionnée (jamais un faux total identique VF = VOSTFR)
  const calibratedEpisodes: Episode[] =
    rawEpisodes.length > 0
      ? selectedLanguage === 'VF'
        ? (vfSeasonEpisodes.length > 0 ? vfSeasonEpisodes : rawEpisodes)
        : (vostfrSeasonEpisodes.length > 0 ? vostfrSeasonEpisodes : rawEpisodes)
      : displayEpisodes;

  // Auto-sélectionne la langue selon disponibilité réelle et préférence Paramètres (FR -> VF, EN -> VOSTFR/VO)
  const [preferredAppLang, setPreferredAppLang] = useState<'fr' | 'en'>(() => getUserSettings().language);
  useEffect(() => subscribeUserSettings((s) => setPreferredAppLang(s.language)), []);

  useEffect(() => {
    const preferVo = preferredAppLang === 'en';
    if (hasVostfrAvailable && !hasVfAvailable && selectedLanguage !== 'VOSTFR') {
      setSelectedLanguage('VOSTFR');
    } else if (hasVfAvailable && !hasVostfrAvailable && selectedLanguage !== 'VF') {
      setSelectedLanguage('VF');
    } else if (hasVfAvailable && hasVostfrAvailable) {
      const targetLang = preferVo ? 'VOSTFR' : 'VF';
      if (selectedLanguage !== targetLang) setSelectedLanguage(targetLang);
    }
  }, [hasVfAvailable, hasVostfrAvailable, selectedSeasonNumber, activeMedia.id, isHydrated, preferredAppLang]);

  // Si l'épisode sélectionné n'existe pas dans la langue choisie, bascule proprement sur un épisode valide
  useEffect(() => {
    if (!hasEpisodes || calibratedEpisodes.length === 0) return;
    if (!selectedEpisode || !calibratedEpisodes.some((e) => e.episodeNumber === selectedEpisode.episodeNumber)) {
      setSelectedEpisode(calibratedEpisodes[0]);
    }
  }, [selectedLanguage, selectedSeasonNumber, calibratedEpisodes.length, activeMedia.id]);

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
    .slice(0, 48);

  // Failed candidate tracker for current playback session
  const failedUrlsRef = useRef<Set<string>>(new Set());

  // Auto-hide controls timer (uniform 3 seconds across all players)
  const resetControlsTimeout = () => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false);
      setShowLanguageMenu(false);
    }, 3000);
  };

  const handlePlayerSurfaceTap = () => {
    if (!hasStarted || isAdActive) return;
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = null;
    }
    setShowControls((prev) => {
      const next = !prev;
      if (next) {
        controlsTimeoutRef.current = setTimeout(() => {
          setShowControls(false);
          setShowLanguageMenu(false);
        }, 3000);
      } else {
        setShowLanguageMenu(false);
      }
      return next;
    });
  };

  // Toast notification helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    if (!adConfig?.enabled) {
      setIsAdActive(false);
      setShowPauseBanner(false);
    }
  }, [adConfig?.enabled]);

  // Timer automatique pour les publicités classiques uniquement (JAMAIS pour VAST qui joue jusqu'à la fin ou clic Ignorer)
  useEffect(() => {
    if (!isAdActive || activeVastUrl) return;
    const timer = setInterval(() => {
      setAdCountdown((prev) => {
        if (prev <= 1) {
          setCanSkipAd(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isAdActive, activeVastUrl]);

  // 1. Stream URL Resolution (Priorité stricte VF -> VOSTFR et isolation absolue par épisode)
  useEffect(() => {
    let isCancelled = false;
    failedUrlsRef.current.clear();
    setResolvedStreamUrl(null);
    resolvedStreamUrlRef.current = null;
    setEmbedFallbackUrl(null);
    setIsResolvingStream(true);

    const detectServerLanguage = (srv: any): 'VF' | 'VOSTFR' => {
      const explicitLang = String(srv?.language || '').toUpperCase().trim();
      const nameStr = String(srv?.name || '').toUpperCase();
      const urlStr = String(srv?.directUrl || srv?.embedUrl || '').toLowerCase();
      if (explicitLang === 'VOSTFR' || explicitLang === 'VOST' || nameStr.includes('VOST') || /\/vostfr\b/i.test(urlStr)) {
        return 'VOSTFR';
      }
      if (explicitLang === 'VF' || nameStr.includes('(VF)') || (/\/vf\b/i.test(urlStr) && !/vostfr/i.test(urlStr))) {
        return 'VF';
      }
      return 'VF';
    };

    const base = getBaseApiUrl();

    // ISOLATION ABSOLUE PAR ÉPISODE :
    // Pour une série ou un animé (dès qu'un épisode existe), on n'utilise JAMAIS activeMedia.servers
    // ni activeMedia.directVideoUrl (qui pointent toujours sur l'Épisode 1 !).
    // Sinon, dès que l'Épisode 4..9 n'a plus de VF (uniquement VOSTFR) ou qu'un serveur VF échoue,
    // le lecteur retombait sur mediaPrimaryUrls (= Épisode 1) et rejouait l'Épisode 1 en boucle !
    const isEpisodeMode = Boolean(selectedEpisode && (rawEpisodes.length > 0 || isSeries));
    const epNumForFilter = selectedEpisode?.episodeNumber || 1;
    const epServers = selectedEpisode?.servers || [];
    const epLevelServers: any[] = [
      ...(selectedEpisode?.directVideoUrl ? [{ directUrl: selectedEpisode.directVideoUrl, embedUrl: selectedEpisode.embedUrl, name: /vostfr/i.test(selectedEpisode.directVideoUrl) ? 'VOSTFR' : 'VF' }] : []),
      ...(selectedEpisode?.embedUrl && selectedEpisode.embedUrl !== selectedEpisode?.directVideoUrl ? [{ embedUrl: selectedEpisode.embedUrl, name: /vostfr/i.test(selectedEpisode.embedUrl) ? 'VOSTFR' : 'VF' }] : []),
      ...epServers,
    ];

    const mediaServers = isEpisodeMode ? [] : (activeMedia.servers || []);

    const scoreCandidate = (u: string) => {
      const l = u.toLowerCase();
      if (l.includes('.m3u8') || l.includes('.mp4')) return 0;
      if (l.includes('kokoflix.') || l.includes('sufgbva.') || l.includes('pioqthn.')) return 1;
      if (l.includes('uqload.')) return 1.5;
      if (l.includes('ansembed.') || l.includes('vidmoly.') || /anime-sama\.[a-z]+\/catalogue\/.*#lien=/i.test(l)) return 2;
      if (l.includes('lplaygo.') || l.includes('luplaylu.') || l.includes('lulustream.') || l.includes('luluvid.')) return 3;
      if (l.includes('fsvid.')) return 4;
      if (l.includes('voe.') || l.includes('sibnet.') || l.includes('sendvid.') || l.includes('vidara.')) return 5;
      if (l.includes('vidzy.')) return 8;
      if (l.includes('fsprotect.')) return 9;
      return 6;
    };

    const extractUniqueUrls = (srvs: any[]) => {
      const raw: string[] = [];
      for (const srv of srvs) {
        const u = srv?.directUrl || srv?.embedUrl;
        if (u && typeof u === 'string' && u.startsWith('http') && !raw.includes(u) && !failedUrlsRef.current.has(u)) {
          raw.push(u);
        }
      }
      return [...raw].sort((a, b) => scoreCandidate(a) - scoreCandidate(b));
    };

    const isPrimaryLang = (srv: any) => detectServerLanguage(srv) === selectedLanguage;
    const epPrimaryUrls = extractUniqueUrls(epLevelServers.filter(isPrimaryLang));
    const epFallbackUrls = extractUniqueUrls(epLevelServers.filter((srv) => !isPrimaryLang(srv)));
    const mediaPrimaryUrls = isEpisodeMode ? [] : extractUniqueUrls(mediaServers.filter(isPrimaryLang));
    const mediaFallbackUrls = isEpisodeMode ? [] : extractUniqueUrls(mediaServers.filter((ms) => !isPrimaryLang(ms)));
    const mergeDedupe = (...lists: string[][]) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const l of lists) for (const u of l) if (!seen.has(u)) { seen.add(u); out.push(u); }
      return out;
    };
    const primaryLangUrls = mergeDedupe(epPrimaryUrls, mediaPrimaryUrls);
    const fallbackLangUrls = mergeDedupe(epFallbackUrls, mediaFallbackUrls);

    // En mode épisode, ne jamais retomber sur activeMedia.directVideoUrl (qui est l'Épisode 1)
    const directFallbackUrl = isEpisodeMode
      ? (selectedEpisode?.directVideoUrl || '')
      : (selectedEpisode?.directVideoUrl || activeMedia.directVideoUrl || '');
    if (directFallbackUrl && directFallbackUrl.startsWith('http') && !directFallbackUrl.includes('/sample.mp4')) {
      const directIsVost = /vostfr/i.test(directFallbackUrl);
      const belongsToPrimary =
        (selectedLanguage === 'VOSTFR' && directIsVost) ||
        (selectedLanguage === 'VF' && !directIsVost);
      const epBucket = belongsToPrimary ? epPrimaryUrls : epFallbackUrls;
      const allBucket = belongsToPrimary ? primaryLangUrls : fallbackLangUrls;
      if (!allBucket.includes(directFallbackUrl)) {
        epBucket.push(directFallbackUrl);
        epBucket.sort((a, b) => scoreCandidate(a) - scoreCandidate(b));
        const merged = mergeDedupe(belongsToPrimary ? epPrimaryUrls : epFallbackUrls, belongsToPrimary ? mediaPrimaryUrls : mediaFallbackUrls);
        allBucket.length = 0;
        allBucket.push(...merged);
      }
    }

    // DramaFren / FlexTV fallback if no HTTP links were present
    if (primaryLangUrls.length === 0 && fallbackLangUrls.length === 0) {
      const epNum = epNumForFilter;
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
        primaryLangUrls.push(`https://${detectedPlatform}.dramafren.org/index.php?page=watch&id=${dwId}&ep=${epNum}&lang=${lang}`);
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
          primaryLangUrls.push(`https://flextv.dramafren.org/index.php?page=watch&id=${flexId}&no=${epNum}`);
        }
      }
    }

    const candidateUrls = [...primaryLangUrls, ...fallbackLangUrls];
    candidateUrlsRef.current = candidateUrls;
    currentCandidateIdxRef.current = 0;

    const buildProxyBackupUrl = (streamUrl: string, headers?: Record<string, string>) => {
      const ref = headers?.Referer || headers?.referer || '';
      const isHls = streamUrl.includes('.m3u8');
      return `${base}/api/proxy-stream?url=${encodeURIComponent(streamUrl)}${ref ? `&referer=${encodeURIComponent(ref)}` : ''}${isHls ? '&type=hls' : ''}`;
    };

    const needsProxyForStream = (streamUrl: string, preferProxy?: boolean) =>
      Boolean(preferProxy) ||
      streamUrl.includes('92.4.142.34') ||
      /[?&]i=92\.4\b/i.test(streamUrl) ||
      (!Capacitor.isNativePlatform() &&
        (streamUrl.includes('fsvid.') ||
          streamUrl.includes('cdn-tnmr.') ||
          streamUrl.includes('lplaygo.') ||
          streamUrl.includes('lulustream.') ||
          streamUrl.includes('vmeas.cloud') ||
          streamUrl.includes('ansembed.') ||
          streamUrl.includes('vidmoly.') ||
          streamUrl.includes('uqload.') ||
          streamUrl.includes('97bf1.')));

    // Resolve single candidate URL (device-first, then Edge/Backend)
    const resolveOne = async (url: string, idx: number): Promise<{ streamUrl: string; backupStream: string; headers?: Record<string, string>; idx: number; sourceUrl: string }> => {
      // 1. Direct client-side extraction via CapacitorHttp (uses phone IP, bypasses CORS & VPS)
      try {
        const localRes = await extractStreamLocally(url);
        if (localRes?.streamUrl && !localRes.streamUrl.includes('/sample.mp4') && !localRes.streamUrl.includes('BigBuckBunny') && !localRes.streamUrl.includes('/taunt/')) {
          return {
            streamUrl: localRes.streamUrl,
            backupStream: buildProxyBackupUrl(localRes.streamUrl, localRes.headers),
            headers: localRes.headers,
            idx,
            sourceUrl: url,
          };
        }
      } catch {}

      // 2. Edge / Backend resolver with 16s timeout (covers cold Anime-Sama #lien resolution)
      const resp = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(url)}`, {
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(16000) : undefined,
      });
      const data = await resp.json();
      if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4') && !data.streamUrl.includes('BigBuckBunny') && !data.streamUrl.includes('/taunt/')) {
        const proxyFull = data.proxyUrl ? `${base}${data.proxyUrl}` : buildProxyBackupUrl(data.streamUrl, data.headers);
        const useProxy = Boolean(proxyFull) && needsProxyForStream(data.streamUrl, data.preferProxy);
        return {
          streamUrl: useProxy ? proxyFull : data.streamUrl,
          backupStream: useProxy ? data.streamUrl : proxyFull,
          headers: data.headers,
          idx,
          sourceUrl: url,
        };
      }
      failedUrlsRef.current.add(url);
      throw new Error('No stream');
    };

    const resolveBucket = async (urlsBucket: string[], baseOffset: number) => {
      for (let start = 0; start < urlsBucket.length; start += 3) {
        if (isCancelled) return false;
        const batch = urlsBucket.slice(start, start + 3);
        try {
          const winner = await Promise.any(batch.map((u, offset) => resolveOne(u, baseOffset + start + offset)));
          if (isCancelled) return true;
          if (winner.headers) {
            await registerNativeStreamHeaders(winner.streamUrl, winner.headers);
            if (isCancelled) return true;
            setStreamHeaders(winner.headers);
          } else {
            await clearNativeStreamHeaders();
          }
          if (winner.backupStream && !candidateUrlsRef.current.includes(winner.backupStream)) {
            candidateUrlsRef.current.splice(winner.idx + 1, 0, winner.backupStream);
          }
          currentCandidateIdxRef.current = winner.idx;
          setIsResolvingStream(false);
          setStreamError(null);
          setEmbedFallbackUrl(null);
          resolvedStreamUrlRef.current = winner.streamUrl;
          setResolvedStreamUrl(winner.streamUrl);
          setResolveAttempt((n) => n + 1);
          return true;
        } catch {
          // Batch failed, try next batch
        }
      }
      return false;
    };

    // Probe ALL servers of selectedLanguage (VF by default) first; only fall back to VOSTFR if zero primary servers work
    async function tryResolveStream() {
      triedNativeExoRef.current = false;
      setStreamHeaders(undefined);
      setEmbedFallbackUrl(null);

      if (primaryLangUrls.length > 0) {
        const okPrimary = await resolveBucket(primaryLangUrls, 0);
        if (okPrimary || isCancelled) return;
      }

      if (fallbackLangUrls.length > 0) {
        const okFallback = await resolveBucket(fallbackLangUrls, primaryLangUrls.length);
        if (okFallback) {
          if (!isCancelled) {
            showToast(
              selectedLanguage === 'VF'
                ? 'Source VF indisponible, lecture en VOSTFR activée automatiquement'
                : 'Source VOSTFR indisponible, lecture en VF activée automatiquement'
            );
          }
          return;
        }
      }

      // If full catalog details are still loading, wait silently instead of flashing an error!
      if (!isHydrated) {
        return;
      }

      // All direct extractors failed — check if a clean iframe embed server is available (prefer primary language first)
      const embedCandidate = candidateUrls.find((u) => {
        const l = u.toLowerCase();
        return !l.includes('vidzy.') && !l.includes('fsprotect.') && (l.includes('lplaygo.') || l.includes('fsvid.') || l.includes('uqload.') || l.includes('vidara.') || l.includes('voe.') || l.includes('ansembed.') || l.includes('vidmoly.'));
      });
      if (!isCancelled && embedCandidate) {
        setIsResolvingStream(false);
        setResolvedStreamUrl(null);
        resolvedStreamUrlRef.current = null;
        setStreamError(null);
        setEmbedFallbackUrl(embedCandidate);
        return;
      }

      // All servers exhausted — never play /ref_video.mp4
      if (!isCancelled) {
        setIsResolvingStream(false);
        setResolvedStreamUrl(null);
        resolvedStreamUrlRef.current = null;
        setEmbedFallbackUrl(null);
        setStreamError('Flux vidéo source indisponible pour ce serveur.');
      }
    }

    setStreamError(null);
    if (candidateUrls.length > 0) {
      tryResolveStream();
    } else if (isHydrated) {
      setIsResolvingStream(false);
      setResolvedStreamUrl(null);
      resolvedStreamUrlRef.current = null;
      setStreamError('Aucune source vidéo disponible pour ce média.');
    }

    return () => {
      isCancelled = true;
    };
  }, [media.id, selectedSeasonNumber, selectedEpisode?.id, selectedEpisode?.episodeNumber, selectedLanguage, isHydrated, hydratedMedia]);

  const lastTrackedPlayRef = useRef<string>('');
  useEffect(() => {
    if (!resolvedStreamUrl) return;
    const key = selectedEpisode ? `${media.id}-${selectedEpisode.id}` : media.id;
    if (lastTrackedPlayRef.current === key) return;
    lastTrackedPlayRef.current = key;
    trackEvent('play', {
      mediaId: media.id,
      title: selectedEpisode ? `${media.title} — Épisode ${selectedEpisode.episodeNumber}` : media.title,
    });
  }, [resolvedStreamUrl, selectedEpisode?.id, media.id, media.title]);

  // Track continuous playback time so mid-movie token refresh / failover NEVER restarts at 00:00
  const lastPlaybackTimeRef = useRef<number>(0);
  const pendingResumeTimeRef = useRef<number>(0);
  const tokenRefreshCountRef = useRef<number>(0);
  const lastRefreshAtRef = useRef<number>(0);
  const isRecoveringStreamRef = useRef<boolean>(false);

  // Reset playback resume markers only when switching to a different movie or episode
  useEffect(() => {
    lastPlaybackTimeRef.current = 0;
    pendingResumeTimeRef.current = 0;
    tokenRefreshCountRef.current = 0;
    isRecoveringStreamRef.current = false;
  }, [media.id, selectedEpisode?.id]);

  // Silent fresh token re-resolution for the CURRENT server (fixes 20-45min signed CDN token expiry & seek errors!)
  const refreshCurrentServerStream = async (): Promise<boolean> => {
    const now = Date.now();
    // Allow up to 3 refreshes per video (at least 4s apart)
    if (tokenRefreshCountRef.current >= 3 || now - lastRefreshAtRef.current < 4000) {
      return false;
    }
    const idx = currentCandidateIdxRef.current;
    const rawUrl = candidateUrlsRef.current[idx];
    if (!rawUrl || rawUrl.includes('/api/proxy-stream')) return false;

    tokenRefreshCountRef.current += 1;
    lastRefreshAtRef.current = now;
    const base = getBaseApiUrl();
    try {
      const localRes = await extractStreamLocally(rawUrl, true).catch(() => null);
      if (localRes?.streamUrl && !localRes.streamUrl.includes('/sample.mp4') && !localRes.streamUrl.includes('BigBuckBunny') && !localRes.streamUrl.includes('/taunt/')) {
        await registerNativeStreamHeaders(localRes.streamUrl, localRes.headers);
        setStreamHeaders(localRes.headers);
        setStreamError(null);
        setIsBuffering(true);
        // Append cache-buster fragment if URL string is identical so React re-triggers HLS attachment cleanly
        const freshUrl = localRes.streamUrl === resolvedStreamUrlRef.current
          ? `${localRes.streamUrl}${localRes.streamUrl.includes('#') ? '&' : '#'}rt=${Date.now()}`
          : localRes.streamUrl;
        isRecoveringStreamRef.current = false;
        resolvedStreamUrlRef.current = freshUrl;
        setResolvedStreamUrl(freshUrl);
        return true;
      }
      const resp = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(rawUrl)}&nocache=1`);
      const data = await resp.json();
      if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4') && !data.streamUrl.includes('BigBuckBunny') && !data.streamUrl.includes('/taunt/')) {
        const proxyFull = data.proxyUrl ? `${base}${data.proxyUrl}` : '';
        const useProxy = Boolean(proxyFull) && (
          Boolean(data.preferProxy) ||
          data.streamUrl.includes('92.4.142.34') ||
          /[?&]i=92\.4\b/i.test(data.streamUrl) ||
          (!Capacitor.isNativePlatform() && (data.streamUrl.includes('uqload.') || data.streamUrl.includes('vmeas.cloud') || data.streamUrl.includes('fsvid.')))
        );
        const nextStream = useProxy ? proxyFull : data.streamUrl;
        if (data.headers) {
          await registerNativeStreamHeaders(nextStream, data.headers);
          setStreamHeaders(data.headers);
        }
        setStreamError(null);
        setIsBuffering(true);
        const freshUrl = nextStream === resolvedStreamUrlRef.current
          ? `${nextStream}${nextStream.includes('#') ? '&' : '#'}rt=${Date.now()}`
          : nextStream;
        isRecoveringStreamRef.current = false;
        resolvedStreamUrlRef.current = freshUrl;
        setResolvedStreamUrl(freshUrl);
        return true;
      }
    } catch {
      // fall through to backup server
    }
    return false;
  };

  // Silent inline automatic failover to next backup server / proxy (preserves exact resume position!)
  const switchToNextBackupServer = async (): Promise<boolean> => {
    if (videoRef.current && videoRef.current.currentTime > 2) {
      lastPlaybackTimeRef.current = videoRef.current.currentTime;
    }
    if (lastPlaybackTimeRef.current > 2 && pendingResumeTimeRef.current < 2) {
      pendingResumeTimeRef.current = lastPlaybackTimeRef.current;
    }
    const urls = candidateUrlsRef.current;
    const base = getBaseApiUrl();
    for (let nextIdx = currentCandidateIdxRef.current + 1; nextIdx < urls.length; nextIdx++) {
      currentCandidateIdxRef.current = nextIdx;
      const url = urls[nextIdx];
      try {
        if (url.includes('/api/proxy-stream')) {
          setStreamError(null);
          setIsBuffering(true);
          setResolvedStreamUrl(url);
          return true;
        }
        const localRes = await extractStreamLocally(url).catch(() => null);
        if (localRes?.streamUrl && !localRes.streamUrl.includes('/sample.mp4') && !localRes.streamUrl.includes('BigBuckBunny') && !localRes.streamUrl.includes('/taunt/')) {
          await registerNativeStreamHeaders(localRes.streamUrl, localRes.headers);
          setStreamHeaders(localRes.headers);
          const ref = localRes.headers?.Referer || localRes.headers?.referer || '';
          const backupStream = `${base}/api/proxy-stream?url=${encodeURIComponent(localRes.streamUrl)}${ref ? `&referer=${encodeURIComponent(ref)}` : ''}${localRes.streamUrl.includes('.m3u8') ? '&type=hls' : ''}`;
          if (!urls.includes(backupStream)) {
            urls.splice(nextIdx + 1, 0, backupStream);
          }
          setStreamError(null);
          setIsBuffering(true);
          resolvedStreamUrlRef.current = localRes.streamUrl;
          setResolvedStreamUrl(localRes.streamUrl);
          return true;
        }
        const resp = await fetch(`${base}/api/stream-url?url=${encodeURIComponent(url)}`);
        const data = await resp.json();
        if (data.success && data.streamUrl && !data.streamUrl.includes('/sample.mp4') && !data.streamUrl.includes('BigBuckBunny') && !data.streamUrl.includes('/taunt/')) {
          const proxyFull = data.proxyUrl ? `${base}${data.proxyUrl}` : '';
          const useProxy = Boolean(proxyFull) && (
            Boolean(data.preferProxy) ||
            data.streamUrl.includes('92.4.142.34') ||
            /[?&]i=92\.4\b/i.test(data.streamUrl) ||
            (!Capacitor.isNativePlatform() && (data.streamUrl.includes('uqload.') || data.streamUrl.includes('vmeas.cloud') || data.streamUrl.includes('fsvid.')))
          );
          const primaryStream = useProxy ? proxyFull : data.streamUrl;
          const backupStream = useProxy ? data.streamUrl : proxyFull;
          if (data.headers) {
            await registerNativeStreamHeaders(primaryStream, data.headers);
            setStreamHeaders(data.headers);
          }
          if (backupStream && !urls.includes(backupStream)) {
            urls.splice(nextIdx + 1, 0, backupStream);
          }
          setStreamError(null);
          setIsBuffering(true);
          resolvedStreamUrlRef.current = primaryStream;
          setResolvedStreamUrl(primaryStream);
          return true;
        }
      } catch {
        // Silently try next backup server
      }
    }
    return false;
  };

  // 2. Video Player & HLS Stream Attachment (only re-attach when resolvedStreamUrl changes, NEVER destroy on Play/Ad!)
  const hasStartedRef = useRef<boolean>(false);
  const isAdActiveRef = useRef<boolean>(false);
  useEffect(() => { hasStartedRef.current = hasStarted; }, [hasStarted]);
  useEffect(() => { isAdActiveRef.current = isAdActive; }, [isAdActive]);

  useEffect(() => {
    if (!videoRef.current || !resolvedStreamUrl) return;

    // Always clear recovery lock when attaching a newly resolved stream so failover can never deadlock
    isRecoveringStreamRef.current = false;
    const video = videoRef.current;
    const cleanStreamUrl = resolvedStreamUrl.split('#rt=')[0];

    const applyResumeAndPlay = () => {
      const resumeAt = pendingResumeTimeRef.current;
      if (resumeAt > 2 && Number.isFinite(resumeAt)) {
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Infinity;
        const safeTarget = Math.min(resumeAt, Math.max(0, dur - 2));
        if (safeTarget > 1 && Math.abs((video.currentTime || 0) - safeTarget) > 1.5) {
          try {
            video.currentTime = safeTarget;
          } catch {}
        }
        pendingResumeTimeRef.current = 0;
      }
      isRecoveringStreamRef.current = false;
      if (hasStartedRef.current && !isAdActiveRef.current && !isUserPausedRef.current) {
        setIsBuffering(true);
        video.play().then(() => {
          setIsBuffering(false);
          setIsPlaying(true);
        }).catch((err) => {
          if (err?.name === 'NotAllowedError') {
            setIsBuffering(false);
            setIsUserPaused(true);
            isUserPausedRef.current = true;
          }
        });
      } else {
        setIsBuffering(false);
      }
    };

    if (cleanStreamUrl.includes('.m3u8') || cleanStreamUrl.includes('type=hls')) {
      if (Hls.isSupported()) {
        if (hlsRef.current) hlsRef.current.destroy();
        let hlsRetryCount = 0;
        let mediaErrorCount = 0;
        const MAX_HLS_RETRIES = 5;
        const uSettings = getUserSettings();
        const heightCap = resolveMaxHlsHeightCap(uSettings);
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          startLevel: -1,
          testBandwidth: false,
          abrEwmaDefaultEstimate: uSettings.dataSaver ? 400000 : 650000,
          startFragPrefetch: true,
          manifestLoadingTimeOut: 15000,
          manifestLoadingMaxRetry: 5,
          manifestLoadingRetryDelay: 800,
          levelLoadingTimeOut: 15000,
          levelLoadingMaxRetry: 5,
          fragLoadingTimeOut: 25000,
          fragLoadingMaxRetry: 6,
          fragLoadingRetryDelay: 800,
          maxBufferLength: uSettings.dataSaver ? 20 : 45,
          maxMaxBufferLength: uSettings.dataSaver ? 40 : 90,
          backBufferLength: 30,
          maxBufferHole: 0.5,
          nudgeMaxRetry: 10,
          nudgeOffset: 0.25,
          startPosition: pendingResumeTimeRef.current > 2 ? pendingResumeTimeRef.current : -1,
        });
        hls.loadSource(cleanStreamUrl);
        hls.attachMedia(video);
        let upgradedFromFastStart = false;
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          hlsRetryCount = 0;
          mediaErrorCount = 0;
          if (Array.isArray(hls.levels) && hls.levels.length > 1) {
            if (heightCap) {
              let targetIdx = 0;
              for (let li = 0; li < hls.levels.length; li++) {
                const h = Number(hls.levels[li]?.height || 0);
                if (h > 0 && h <= heightCap) targetIdx = li;
              }
              hls.autoLevelCapping = targetIdx;
              hls.currentLevel = targetIdx;
            } else {
              // Fast-start on the lightest variant (~1.5 MB segment instead of 8 MB 1080p segment) so frame 1 plays in <2s, then ABR upgrades to 1080p!
              let lightestIdx = 0;
              let minBw = Infinity;
              for (let li = 0; li < hls.levels.length; li++) {
                const bw = Number(hls.levels[li]?.bitrate || 0);
                if (bw > 0 && bw < minBw) {
                  minBw = bw;
                  lightestIdx = li;
                }
              }
              hls.nextLoadLevel = lightestIdx;
              hls.currentLevel = lightestIdx;
            }
          }
          applyResumeAndPlay();
        });
        hls.on(Hls.Events.FRAG_BUFFERED, () => {
          if (!upgradedFromFastStart && !heightCap && Array.isArray(hls.levels) && hls.levels.length > 1) {
            upgradedFromFastStart = true;
            hls.currentLevel = -1; // Re-enable full Auto ABR (up to 1080p) right after first segment buffers
          }
        });
        hls.on(Hls.Events.ERROR, (_, errData) => {
          if (!errData.fatal) {
            // Non-fatal buffer stall / hole during long movie or seek: gently nudge & keep loading
            if (errData.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR || errData.details === Hls.ErrorDetails.BUFFER_SEEK_OVER_HOLE) {
              if (video && video.readyState < 3) setIsBuffering(true);
            }
            return;
          }

          const httpCode = (errData as any)?.response?.code;
          const savedPos = Math.max(video?.currentTime || 0, lastPlaybackTimeRef.current || 0);
          if (savedPos > 2) {
            lastPlaybackTimeRef.current = savedPos;
            pendingResumeTimeRef.current = savedPos;
          }
          console.warn('[HLS Fatal Error]', errData.type, errData.details, `code=${httpCode}`, `pos=${Math.round(savedPos)}s`, `retry ${hlsRetryCount}/${MAX_HLS_RETRIES}`);

          // 1. Recoverable MEDIA_ERROR (timestamp jump / codec glitch on seek)
          if (errData.type === Hls.ErrorTypes.MEDIA_ERROR && mediaErrorCount < 2) {
            mediaErrorCount += 1;
            if (mediaErrorCount === 2) {
              try { hls.swapAudioCodec(); } catch {}
            }
            hls.recoverMediaError();
            return;
          }

          // 2. Transient NETWORK_ERROR (not 401/403/410 token expiry)
          if (errData.type === Hls.ErrorTypes.NETWORK_ERROR && ![401, 403, 404, 410].includes(Number(httpCode)) && hlsRetryCount < MAX_HLS_RETRIES) {
            hlsRetryCount += 1;
            setIsBuffering(true);
            setTimeout(() => {
              try {
                hls.startLoad(savedPos > 2 ? savedPos : -1);
              } catch {}
            }, 600 * hlsRetryCount);
            return;
          }

          // 3. Expired token (403/401/410) or exhausted retries: silently refresh fresh token at EXACT savedPos BEFORE failing over!
          if (isRecoveringStreamRef.current) return;
          isRecoveringStreamRef.current = true;
          setIsBuffering(true);
          hls.destroy();
          refreshCurrentServerStream().then((refreshed) => {
            if (refreshed) return;
            switchToNextBackupServer().then((switched) => {
              isRecoveringStreamRef.current = false;
              if (!switched) {
                setIsBuffering(false);
                setResolvedStreamUrl(null);
                setStreamError('Erreur de lecture du flux vidéo source.');
              }
            });
          });
        });
        hlsRef.current = hls;
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = cleanStreamUrl;
        const onMeta = () => applyResumeAndPlay();
        video.addEventListener('loadedmetadata', onMeta, { once: true });
      }
    } else {
      video.src = cleanStreamUrl;
      const onMeta = () => applyResumeAndPlay();
      video.addEventListener('loadedmetadata', onMeta, { once: true });
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [resolvedStreamUrl, resolveAttempt]);

  // Resume/start inline playback (YouTube-style: never auto-enlarge unless user taps Fullscreen)
  useEffect(() => {
    if (hasStarted && !isAdActive && !isUserPaused && videoRef.current && resolvedStreamUrl) {
      setIsBuffering(true);
      videoRef.current.play().then(() => {
        setIsBuffering(false);
        setIsPlaying(true);
      }).catch((err) => {
        if (err?.name === 'NotAllowedError') {
          setIsBuffering(false);
          setIsUserPaused(true);
          isUserPausedRef.current = true;
        }
      });
    }
  }, [hasStarted, isAdActive, isUserPaused, resolvedStreamUrl]);

  // Stall Watchdog: if stream stays stuck loading at 0s (readyState < 2) for 16s, failover silently to next server
  // (16s avoids aborting healthy 20s HLS segments on mobile networks!)
  useEffect(() => {
    if (!hasStarted || isAdActive || isUserPaused || !resolvedStreamUrl || streamError) return;
    const stallTimer = setTimeout(() => {
      const v = videoRef.current;
      if (!v || isUserPausedRef.current || isAdActiveRef.current || isRecoveringStreamRef.current) return;
      if (v.readyState < 2 && v.currentTime === 0) {
        console.warn('[Player Stall Watchdog] Flux bloqué > 16s, bascule automatique sur le serveur suivant...');
        switchToNextBackupServer().then((switched) => {
          if (!switched) {
            setIsBuffering(false);
            setIsPlaying(false);
            setStreamError('Flux vidéo source indisponible pour ce serveur.');
          }
        });
      }
    }, 16000);
    return () => clearTimeout(stallTimer);
  }, [hasStarted, isAdActive, isUserPaused, resolvedStreamUrl, streamError, resolveAttempt]);

  // 3. Play / Pause Toggle
  const togglePlayPause = () => {
    const maxAds = adConfig?.maxAdsPerVideo ?? -1;
    const canShowAd = !isVip && Boolean(adConfig?.enabled) && maxAds !== 0 && (maxAds < 0 || adsShownCountRef.current < maxAds);

    if (!hasStarted) {
      setHasStarted(true);
      setIsUserPaused(false);
      isUserPausedRef.current = false;

      // Stratégie Pro Mainstream : 1) HilltopAds VAST pré-roll (ou VAST générique), 2) Pré-roll classique, 3) Monetag SmartLink plafonné
      const hilltop = adConfig?.proStrategy?.hilltopAds;
      const hilltopVastUrl =
        hilltop?.enabled && hilltop?.vastEnabled !== false && hilltop?.vastTagUrl?.trim()
          ? hilltop.vastTagUrl.trim()
          : (adConfig?.preRoll as any)?.vastTagUrl?.trim() || '';
      const hilltopFreqMin = Number(hilltop?.frequencyMinutes ?? 0);
      const canRunVast =
        canShowAd &&
        Boolean(hilltopVastUrl) &&
        canTriggerAdCooldown('hilltop_vast', hilltopFreqMin);

      if (canRunVast) {
        adsShownCountRef.current += 1;
        markAdTriggered('hilltop_vast');
        setActiveVastUrl(hilltopVastUrl);
        setIsAdActive(true);
        setCurrentAdType('preroll');
      } else if (canShowAd && adConfig?.preRoll?.enabled) {
        adsShownCountRef.current += 1;
        setActiveVastUrl(null);
        setIsAdActive(true);
        setCurrentAdType('preroll');
        setAdCountdown(Math.min(5, Math.max(1, Number(adConfig.preRoll.skipDelaySeconds || 5))));
        setCanSkipAd(false);
      } else {
        // Monetag SmartLink (Mainstream uniquement, plafonné en fréquence)
        triggerMonetagSmartLinkIfEligible(adConfig, isVip);
        setIsBuffering(true);
        resetControlsTimeout();
        if (videoRef.current && resolvedStreamUrl) {
          videoRef.current.play().then(() => {
            setIsBuffering(false);
            setIsPlaying(true);
            resetControlsTimeout();
          }).catch(() => {});
        }
      }
      return;
    }

    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      pauseCountRef.current += 1;
      setPauseAdMode(pauseCountRef.current % 2 === 1 ? 'video' : 'image');
      setIsPlaying(false);
      setIsUserPaused(true);
      isUserPausedRef.current = true;
      setIsBuffering(false);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      setShowControls(true);
      if (!isVip && adConfig?.enabled && maxAds !== 0 && adConfig.pauseBanner?.enabled) {
        setShowPauseBanner(true);
      }
      const htUrl = adConfig?.proStrategy?.hilltopAds?.enabled ? adConfig?.proStrategy?.hilltopAds?.vastTagUrl?.trim() : '';
      if (!isVip && adConfig?.enabled && htUrl) {
        resolveVastAd(htUrl, 0, 'https://app.koda-app.site/')
          .then((parsed) => {
            if (!parsed?.mediaUrl) return;
            setPauseVastAd(parsed);
            if (pauseVastImpRef.current !== parsed.mediaUrl) {
              pauseVastImpRef.current = parsed.mediaUrl;
              fireVastBeacons(parsed.impressions);
            }
          })
          .catch(() => {});
      }
    } else {
      setShowEndScreen(false);
      setShowPauseBanner(false);
      setIsUserPaused(false);
      isUserPausedRef.current = false;
      setIsBuffering(true);
      resetControlsTimeout();
      videoRef.current.play().then(() => {
        setIsBuffering(false);
        setIsPlaying(true);
        resetControlsTimeout();
      }).catch(() => {});
    }
  };

  // 4. Fullscreen & Orientation Lock (Format paysage automatique uniquement pour Films & Séries)
  const toggleFullscreen = async () => {
    if (!playerContainerRef.current) return;

    try {
      if (!isFullscreen && !document.fullscreenElement) {
        (window as any).AndroidFullscreen?.enterFullscreen?.();
        if (playerContainerRef.current.requestFullscreen) {
          await playerContainerRef.current.requestFullscreen().catch(() => {});
        } else if ((playerContainerRef.current as any).webkitRequestFullscreen) {
          await (playerContainerRef.current as any).webkitRequestFullscreen().catch(() => {});
        }
        await setNativeOrientation('landscape');
        setIsFullscreen(true);
        setTickerDismissed(false);
      } else {
        (window as any).AndroidFullscreen?.exitFullscreen?.();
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
    const handleFsChange = () => {
      const isFs = Boolean(
        document.fullscreenElement || (document as any).webkitFullscreenElement
      );
      if (!isFs && window.innerWidth <= window.innerHeight) {
        setIsFullscreen(false);
        (window as any).AndroidFullscreen?.exitFullscreen?.();
        setNativeOrientation('portrait');
      } else if (isFs) {
        setIsFullscreen(true);
        setTickerDismissed(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    window.addEventListener('resize', syncFsState);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
      window.removeEventListener('resize', syncFsState);
      (window as any).AndroidFullscreen?.exitFullscreen?.();
      setNativeOrientation('portrait');
    };
  }, []);

  // 5. Time Updates & YouTube Mid-Roll triggers
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 0;
    if (cur > 1.5 && Number.isFinite(cur)) {
      lastPlaybackTimeRef.current = cur;
    }
    setCurrentTime(cur);
    setDuration(dur);

    const maxAds = adConfig?.maxAdsPerVideo ?? -1;
    if (isVip || !adConfig?.enabled || maxAds === 0) return;
    if (maxAds > 0 && adsShownCountRef.current >= maxAds) return;

    // HilltopAds Mainstream Mid-Roll VAST à 50% de la vidéo
    const hilltopCfg = adConfig?.proStrategy?.hilltopAds;
    const hilltopVast = hilltopCfg?.enabled && hilltopCfg?.midRollEnabled && hilltopCfg?.vastTagUrl?.trim()
      ? hilltopCfg.vastTagUrl.trim()
      : '';
    if (hilltopVast && !hilltopMidRollDoneRef.current && !isAdActive && Number.isFinite(dur) && dur >= 120 && cur >= dur * 0.5) {
      hilltopMidRollDoneRef.current = true;
      adsShownCountRef.current += 1;
      try { videoRef.current.pause(); } catch {}
      setIsPlaying(false);
      setCurrentAdType('midroll');
      setActiveVastUrl(hilltopVast);
      setIsAdActive(true);
      return;
    }

    if (adConfig.midRoll?.enabled === false) return;

    // Mid-roll checkpoints at 25%, 50%, 75%
    if (dur > 60) {
      const points = [Math.floor(dur * 0.25), Math.floor(dur * 0.50), Math.floor(dur * 0.75)];
      for (const p of points) {
        if (cur >= p - 5 && cur < p && !consumedMidRolls.has(p)) {
          setShowUpcomingAdWarning(true);
        } else if (cur >= p && !consumedMidRolls.has(p)) {
          adsShownCountRef.current += 1;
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

  // Seek Progress (tracks target position & triggers HLS segment load immediately)
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    if (!Number.isFinite(newTime)) return;
    lastPlaybackTimeRef.current = newTime;
    pendingResumeTimeRef.current = 0;
    setCurrentTime(newTime);
    setIsBuffering(true);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
      if (hlsRef.current) {
        try { hlsRef.current.startLoad(newTime); } catch {}
      }
    }
  };

  const handleSkipSeconds = (delta: number) => {
    if (!videoRef.current) return;
    const target = Math.max(0, Math.min(duration, videoRef.current.currentTime + delta));
    lastPlaybackTimeRef.current = target;
    videoRef.current.currentTime = target;
    setCurrentTime(target);
    if (hlsRef.current) {
      try { hlsRef.current.startLoad(target); } catch {}
    }
    resetControlsTimeout();
  };

  // Format MM:SS
  const formatTime = (sec: number) => {
    if (isNaN(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const totalCommentsCount = comments.reduce(
    (acc, c) => acc + 1 + (Array.isArray(c.replies) ? c.replies.length : 0),
    0
  );

  const handleStartReply = (parentId: string, targetAuthor: string, mentionPrefix?: string) => {
    if (!currentUsername) {
      showToast('Inscrivez-vous gratuitement pour répondre');
      onOpenAuth?.('register');
      return;
    }
    setActiveTab('commentaires');
    setReplyingTo({ id: parentId, author: targetAuthor });
    if (mentionPrefix && !newCommentText.startsWith(mentionPrefix)) {
      setNewCommentText(mentionPrefix);
    }
    setTimeout(() => commentInputRef.current?.focus(), 100);
  };

  // Post Real Comment or Reply to Database
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUsername) {
      showToast('Connectez-vous ou inscrivez-vous gratuitement pour commenter');
      onOpenAuth?.('register');
      return;
    }
    if (!newCommentText.trim()) return;
    const wasReply = Boolean(replyingTo);
    const updated = await postRealComment(media.id, {
      author: currentUsername,
      text: newCommentText.trim(),
      rating: wasReply ? 5 : newCommentRating,
      parentId: replyingTo?.id,
    });
    if (updated.length > 0) {
      setComments(updated);
      setNewCommentText('');
      setReplyingTo(null);
      showToast(wasReply ? 'Réponse publiée !' : 'Commentaire publié !');
    } else {
      showToast('Impossible de publier le commentaire. Vérifiez votre connexion.');
    }
  };

  const handleToggleLike = async (commentId: string) => {
    const updated = await likeRealComment(media.id, commentId);
    if (updated.length > 0) setComments(updated);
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

  // Download Handler (Guest & Free: 2 downloads/day max across whole app; VIP: unlimited; Rewarded Ad: +1)
  const handleDownload = async (bypassQuotaOnce?: boolean | React.MouseEvent) => {
    const isRewardedBypass = bypassQuotaOnce === true;
    if (downloadProgress !== null) {
      if (onOpenDownloads) {
        onOpenDownloads();
      } else {
        showToast(`Téléchargement en cours (${downloadProgress}%)...`);
      }
      return;
    }

    const existing = getOfflineDownloadById(activeDownloadKey);
    if (existing) {
      if (existing.localUri && Capacitor.isNativePlatform()) {
        showToast('Déjà téléchargé ! Lecture hors-ligne...');
        await playWithNativeExoPlayer({
          url: existing.localUri,
          title: existing.title,
          subtitle: existing.episodeTitle,
        }).catch(() => {});
      } else if (onOpenDownloads) {
        onOpenDownloads();
      }
      return;
    }

    if (!isVip && !isRewardedBypass) {
      const quota = checkFreeDownloadQuota(
        maxDailyDownloads,
        getActiveDownloads().map((d) => d.id)
      );
      if (!quota.allowed) {
        setProDownloadModal('daily_limit');
        return;
      }
    }

    const isSeriesItem = media.type === 'series';
    const epNum = selectedEpisode?.episodeNumber || 1;
    const epLabel = isSeriesItem
      ? `S${selectedSeasonNumber} Épisode ${epNum}${selectedEpisode?.title ? ` • ${selectedEpisode.title}` : ''}`
      : undefined;
    const baseFileName = isSeriesItem
      ? `${media.title}_S${selectedSeasonNumber}E${epNum}`
      : media.title;

    showToast(`⏳ Téléchargement démarré : ${media.title} (onglet Téléch. en bas)`);

    enqueueVideoDownload({
      id: activeDownloadKey,
      mediaId: media.id,
      title: media.title,
      episodeTitle: epLabel,
      seasonNumber: isSeriesItem ? selectedSeasonNumber : undefined,
      episodeNumber: isSeriesItem ? epNum : undefined,
      type: isSeriesItem ? 'series' : 'movie',
      poster: media.poster,
      backdrop: media.backdrop,
      fileName: baseFileName,
      subFolder: isSeriesItem ? `${media.title}_Saison_${selectedSeasonNumber}` : undefined,
      resolvedStreamUrl,
      streamHeaders,
      candidateUrls: candidateUrlsRef.current,
      apiBaseUrl: getBaseApiUrl(),
      isVip,
      maxDailyDownloads,
      bypassQuotaOnce: isRewardedBypass,
      onQuotaExceeded: () => setProDownloadModal('daily_limit'),
      onSuccess: () => {
        showToast(`✅ "${media.title}" prêt dans Téléchargements !`);
      },
      onError: (msg) => {
        showToast(`Échec du téléchargement : ${msg}`);
      },
    });
  };

  // Téléchargement en masse de toute la saison EXACTEMENT sélectionnée (calibrée sur la langue active VF/VOSTFR)
  const handleDownloadFullSeason = () => {
    if (!currentUsername) {
      setShowDownloadAuthModal(true);
      return;
    }
    if (!isVip) {
      setProDownloadModal('full_season');
      return;
    }
    const targetSeasonObj = availableSeasons.find((s) => (s.seasonNumber || 1) === selectedSeasonNumber);
    const seasonNum = targetSeasonObj?.seasonNumber || selectedSeasonNumber;
    const seasonRawEps = targetSeasonObj?.episodes || calibratedEpisodes;
    const langFilteredEps = seasonRawEps.filter((ep) =>
      (ep.servers || []).some((s) => detectServerLangGlobal(s) === selectedLanguage)
    );
    const exactSeasonEps = langFilteredEps.length > 0 ? langFilteredEps : seasonRawEps;
    const epsToDownload = exactSeasonEps.filter((ep) => {
      const key = buildDownloadKey(media.id, seasonNum, ep.episodeNumber);
      return !getOfflineDownloadById(key);
    });
    if (epsToDownload.length === 0) {
      showToast(`Tous les épisodes de la Saison ${seasonNum} sont déjà téléchargés !`);
      onOpenDownloads?.();
      return;
    }
    const folderName = `${media.title}_Saison_${seasonNum}`;
    const items = epsToDownload.map((ep) => {
      const epSrvs = (ep.servers || []).filter((s) => detectServerLangGlobal(s) === selectedLanguage);
      const fallbackSrvs = epSrvs.length > 0 ? epSrvs : (ep.servers || []);
      const urls = [
        ...fallbackSrvs.map((s) => (s as any).directUrl || s.embedUrl || ''),
        ep.directVideoUrl || '',
        ep.embedUrl || '',
      ].filter((u) => typeof u === 'string' && u.startsWith('http'));
      return {
        id: buildDownloadKey(media.id, seasonNum, ep.episodeNumber),
        mediaId: media.id,
        title: media.title,
        episodeTitle: `S${seasonNum} Épisode ${ep.episodeNumber}${ep.title ? ` • ${ep.title}` : ''}`,
        seasonNumber: seasonNum,
        episodeNumber: ep.episodeNumber,
        poster: media.poster,
        backdrop: media.backdrop,
        fileName: `${media.title}_S${seasonNum}E${ep.episodeNumber}`,
        subFolder: folderName,
        candidateUrls: [...new Set(urls)],
      };
    });
    showToast(`⬇️ Saison ${seasonNum} (${items.length} ép.) lancée en arrière-plan !`);
    enqueueSeasonDownload({
      items,
      apiBaseUrl: getBaseApiUrl(),
      concurrency: 2,
      onAllComplete: (ok, fail) => {
        if (ok > 0 && fail === 0) {
          showToast(`✅ Saison ${seasonNum} téléchargée (${ok} ép.) dans Koda/${folderName} !`);
        } else if (ok > 0) {
          showToast(`✅ ${ok}/${items.length} épisodes de la Saison ${seasonNum} téléchargés (${fail} indisponibles).`);
        } else {
          showToast(`Échec du téléchargement de la Saison ${seasonNum}.`);
        }
      },
    });
  };

  return (
    <div ref={topAnchorRef} className="min-h-screen bg-black text-white pb-24 select-none animate-fadeIn border-none">
      {/* 🎬 1. RECTANGULAR INLINE VIDEO PLAYER (FORMAT RECTANGULAIRE CONFORME À LA CAPTURE) */}
      <div
        ref={playerContainerRef}
        onClick={handlePlayerSurfaceTap}
        className={`relative w-full bg-[#0B0D12] overflow-hidden select-none transition-all ${
          isFullscreen
            ? 'fixed inset-0 z-[9999] w-screen h-screen flex items-center justify-center bg-black'
            : 'aspect-[16/9] sm:aspect-[16/10] max-h-[360px] border-none'
        }`}
      >
        {/* VIDEO ELEMENT (100% NOTRE PROPRE LECTEUR NATIF, ZÉRO LECTEUR DISTANT) */}
        {embedFallbackUrl && !resolvedStreamUrl && hasStarted && (
          <iframe
            src={embedFallbackUrl}
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0 z-10"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen; accelerometer; gyroscope"
            allowFullScreen
            title={media.title}
          />
        )}
        <video
          ref={videoRef}
          playsInline
          poster={media.backdrop || media.poster || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}
          className={`w-full h-full object-contain cursor-pointer transition-opacity duration-200 ${
            !hasStarted || isResolvingStream ? 'opacity-0' : 'opacity-100'
          }`}
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onLoadedData={() => setIsBuffering(false)}
          onPlaying={() => {
            setIsBuffering(false);
            setIsPlaying(true);
            resetControlsTimeout();
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            const hilltopCfg = adConfig?.proStrategy?.hilltopAds;
            const hilltopVast =
              !isVip && adConfig?.enabled && hilltopCfg?.enabled && hilltopCfg?.postRollEnabled && hilltopCfg?.vastTagUrl?.trim()
                ? hilltopCfg.vastTagUrl.trim()
                : '';
            if (hilltopVast && !hilltopPostRollDoneRef.current && !isAdActive) {
              hilltopPostRollDoneRef.current = true;
              setCurrentAdType('postroll');
              setActiveVastUrl(hilltopVast);
              setIsAdActive(true);
            } else if (nextEpisodeTarget) {
              setNextEpCountdown(5);
            } else {
              setHasStarted(false);
              setShowEndScreen(true);
            }
          }}
          onError={() => {
            if (isRecoveringStreamRef.current) return;
            isRecoveringStreamRef.current = true;
            const savedPos = Math.max(videoRef.current?.currentTime || 0, lastPlaybackTimeRef.current || 0);
            if (savedPos > 2) {
              lastPlaybackTimeRef.current = savedPos;
              pendingResumeTimeRef.current = savedPos;
            }
            setIsBuffering(true);
            console.warn('[Player] Stream error at', Math.round(savedPos), 's — refreshing token before backup:', resolvedStreamUrl);
            refreshCurrentServerStream().then((refreshed) => {
              if (refreshed) return;
              if (resolvedStreamUrl) failedUrlsRef.current.add(resolvedStreamUrl);
              switchToNextBackupServer().then((switched) => {
                isRecoveringStreamRef.current = false;
                if (!switched) {
                  setIsBuffering(false);
                  setIsPlaying(false);
                  setStreamError('Le flux source n’a pas pu être chargé.');
                }
              });
            });
          }}
          onClick={(e) => {
            e.stopPropagation();
            handlePlayerSurfaceTap();
          }}
        />

        {/* ERREUR FLUX SOURCE (UNIQUEMENT SI TOUS LES SERVEURS ONT ÉCHOUÉ APRÈS RÉSOLUTION) */}
        {streamError && hasStarted && !isResolvingStream && !resolvedStreamUrl && !embedFallbackUrl && !isAdActive && (
          <div className="absolute inset-0 z-20 bg-black/90 flex flex-col items-center justify-center p-4 text-center gap-2">
            <p className="text-xs font-bold text-rose-400">{streamError}</p>
            <p className="text-[11px] text-slate-400">Changez de serveur ou de langue (VF / VOSTFR).</p>
          </div>
        )}

        {/* POSTER INITIAL AVEC VIGNETTES SI LA LECTURE N'A PAS ENCORE COMMENCÉ OU EST EN CHARGEMENT */}
        {(!hasStarted || isResolvingStream) && (
          <div className="absolute inset-0 z-10 bg-[#0B0D12]">
            <img
              src={media.backdrop || media.poster}
              alt={media.title}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/60 pointer-events-none" />
          </div>
        )}

        {/* EN-TÊTE DU LECTEUR STYLE NETFLIX : RETOUR + TITRE / ÉPISODE + CAST & QUALITÉ */}
        <div
          className={`absolute top-0 inset-x-0 px-3 pt-2.5 pb-6 bg-gradient-to-b from-black/85 via-black/40 to-transparent flex items-center justify-between z-30 transition-opacity duration-300 ${
            showControls || !hasStarted ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            onClick={isFullscreen ? toggleFullscreen : onBack}
            className="flex items-center gap-2.5 text-white active:scale-95 transition-transform min-w-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5 shrink-0 drop-shadow" />
            <div className="min-w-0 text-left">
              <div className="text-xs sm:text-sm font-bold text-white tracking-tight truncate max-w-[190px] sm:max-w-[300px] drop-shadow">
                {media.title}
              </div>
              {isSeries && selectedEpisode && (
                <div className="text-[10px] font-medium text-white/75 truncate">
                  S{selectedSeasonNumber} • Épisode {selectedEpisode.episodeNumber}
                </div>
              )}
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsCastModalOpen(true);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white text-[11px] font-semibold active:scale-95 transition-all cursor-pointer"
              title="Caster sur votre TV"
            >
              <Cast className="w-3.5 h-3.5" />
              <span>TV</span>
            </button>
            <div
              className={`px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider ${
                isVip
                  ? 'bg-amber-400/20 border border-amber-400/80 text-amber-300'
                  : 'bg-white/10 border border-white/25 text-white/90'
              }`}
            >
              {isVip ? '4K' : 'HD'}
            </div>
          </div>
        </div>

        {/* CONTRÔLES CENTRAUX STYLE NETFLIX : -10s | PLAY / PAUSE | +10s */}
        {!isAdActive && (
          <div
            className={`absolute inset-0 flex items-center justify-center z-25 pointer-events-none transition-opacity duration-200 ${
              !hasStarted || isUserPaused || isResolvingStream || isBuffering || !isPlaying || showControls
                ? 'opacity-100 bg-black/30'
                : 'opacity-0'
            }`}
          >
            {hasStarted && !isUserPaused && (isResolvingStream || isBuffering) ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-11 h-11 rounded-full border-[3px] border-white/15 border-t-[#E50914] animate-spin" />
              </div>
            ) : (
              <div className="flex items-center gap-8 sm:gap-12 pointer-events-auto">
                {hasStarted && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSkipSeconds(-10);
                    }}
                    className="flex flex-col items-center justify-center w-12 h-12 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-xs text-white active:scale-90 transition-transform cursor-pointer"
                    title="Reculer de 10s"
                  >
                    <RotateCcw className="w-5 h-5" />
                    <span className="text-[9px] font-bold leading-none mt-0.5">10</span>
                  </button>
                )}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlayPause();
                  }}
                  className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-md border border-white/30 text-white flex items-center justify-center shadow-2xl active:scale-90 transition-all cursor-pointer"
                  title={isPlaying ? 'Mettre en pause' : 'Lancer la lecture'}
                >
                  {hasStarted && isPlaying && !isUserPaused ? (
                    <Pause className="w-8 h-8 fill-current" />
                  ) : (
                    <Play className="w-8 h-8 fill-current ml-1" />
                  )}
                </button>

                {hasStarted && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSkipSeconds(10);
                    }}
                    className="flex flex-col items-center justify-center w-12 h-12 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-xs text-white active:scale-90 transition-transform cursor-pointer"
                    title="Avancer de 10s"
                  >
                    <RotateCw className="w-5 h-5" />
                    <span className="text-[9px] font-bold leading-none mt-0.5">10</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* BANDE INFÉRIEURE STYLE NETFLIX : TIMELINE ROUGE + VITESSE + ÉPISODE SUIVANT + PLEIN ÉCRAN */}
        <div
          className={`absolute bottom-0 inset-x-0 px-3 pt-6 pb-2.5 bg-gradient-to-t from-black/95 via-black/65 to-transparent z-30 space-y-1.5 transition-opacity duration-300 ${
            showControls || !hasStarted ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Timeline Netflix */}
          <div className="flex items-center gap-2.5">
            <span className="text-[10.5px] font-mono font-semibold text-white/90 shrink-0 tabular-nums">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center group">
              <div className="w-full h-[3px] group-hover:h-[5px] transition-all rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-[#E50914] rounded-full"
                  style={{ width: `${Math.min(100, (currentTime / Math.max(1, duration || 60)) * 100)}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 60}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="text-[10.5px] font-mono font-semibold text-white/75 shrink-0 tabular-nums">
              -{formatTime(Math.max(0, (duration || 60) - currentTime))}
            </span>
          </div>

          {/* Barre d'actions rapide Netflix */}
          <div className="flex items-center justify-between pt-0.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const speeds = [1, 1.25, 1.5, 2];
                  const nextSpeed = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
                  setPlaybackRate(nextSpeed);
                  if (videoRef.current) videoRef.current.playbackRate = nextSpeed;
                }}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white/90 cursor-pointer active:scale-95 transition-all"
              >
                Vitesse {playbackRate}x
              </button>

              {nextEpisodeTarget && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playNextEpisodeNow();
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10.5px] font-bold text-white/95 cursor-pointer active:scale-95 transition-all"
                >
                  <span>Ép. suivant</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              onClick={toggleFullscreen}
              className="p-1 rounded text-white/90 hover:text-white active:scale-90 transition-transform shrink-0 cursor-pointer"
              title={isFullscreen ? 'Réduire' : 'Plein écran paysage'}
            >
              {isFullscreen ? (
                <Minimize className="w-4 h-4 drop-shadow" />
              ) : (
                <Maximize className="w-4 h-4 drop-shadow" />
              )}
            </button>
          </div>
        </div>

        {/* VAST PRE-ROLL / MID-ROLL / POST-ROLL VIDEO (HILLTOPADS MAINSTREAM) */}
        {isAdActive && activeVastUrl && !isVip && adConfig?.enabled && (
          <VastPreRollOverlay
            vastTagUrl={activeVastUrl}
            fallbackVastTagUrl={adConfig?.proStrategy?.hilltopAds?.shortsVastTagUrl || undefined}
            fallbackBannerZoneId="6154260"
            fallbackBannerSize="300x100"
            refererUrl="https://app.koda-app.site/"
            skipDelaySeconds={adConfig?.proStrategy?.hilltopAds?.skipDelaySeconds ?? adConfig?.preRoll?.skipDelaySeconds ?? 5}
            badgeLabel="AD"
            onFinish={() => {
              setActiveVastUrl(null);
              setIsAdActive(false);
              if (currentAdType === 'postroll') {
                setHasStarted(false);
                setShowEndScreen(true);
              } else if (videoRef.current) {
                videoRef.current.play().catch(() => {});
              }
            }}
          />
        )}

        {/* PAUSE AD ALTERNÉE (EXOCLICK 300x250 / VIDÉO VAST / IMAGE) SUR FILMS, SÉRIES & ANIMÉS */}
        {isUserPaused &&
          hasStarted &&
          !isPlaying &&
          !isAdActive &&
          !showEndScreen &&
          !isVip &&
          adConfig?.enabled &&
          (Boolean(adConfig?.proStrategy?.hilltopAds?.pauseBanner300x250Html) || Boolean(pauseVastAd?.mediaUrl) || Boolean(adConfig?.pauseBanner?.enabled)) && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 z-35 bg-black/82 backdrop-blur-sm flex flex-col items-center justify-center p-2.5 gap-2"
            >
              <div className="w-full max-w-[310px] flex items-center justify-between px-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  Pause • AD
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
              {adConfig?.proStrategy?.hilltopAds?.pauseBanner300x250Html ? (
                <div className="w-[300px] max-w-full h-[155px] sm:h-[250px] rounded-xl overflow-hidden border border-white/15 bg-black shadow-xl flex items-center justify-center">
                  <iframe
                    srcDoc={`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;display:flex;align-items:center;justify-content:center;background:#000;overflow:hidden;">${adConfig.proStrategy.hilltopAds.pauseBanner300x250Html}</body></html>`}
                    title="Publicité Pause 300x250"
                    className="w-[300px] h-[250px] border-0 scale-[0.62] sm:scale-100 origin-center"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                  />
                </div>
              ) : pauseAdMode === 'image' && adConfig?.pauseBanner?.enabled && adConfig?.pauseBanner?.imageUrl ? (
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
                  className="relative w-full max-w-[300px] h-[110px] rounded-xl overflow-hidden border border-amber-400/35 bg-black shadow-xl block"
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
              ) : pauseVastAd?.mediaUrl ? (
                <div
                  onClick={() => {
                    fireVastBeacons(pauseVastAd.clickTrackings);
                    if (pauseVastAd.clickThroughUrl) {
                      try { window.open(pauseVastAd.clickThroughUrl, '_blank', 'noopener,noreferrer'); } catch {}
                    }
                  }}
                  className="relative w-full max-w-[300px] h-[110px] rounded-xl overflow-hidden border border-amber-400/35 bg-black shadow-xl cursor-pointer"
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
                    <span className="px-2.5 py-0.5 rounded-full bg-white text-black text-[10px] font-black shadow">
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

        {/* PASSAGE AUTOMATIQUE ÉPISODE SUIVANT (STYLE NETFLIX) */}
        {nextEpCountdown !== null && nextEpisodeTarget && !isAdActive && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-xs rounded-2xl bg-[#12151f] border border-white/15 p-4 text-center space-y-3 shadow-2xl">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Épisode suivant dans {nextEpCountdown}s
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-black text-white">
                  Saison {nextEpisodeTarget.seasonNumber} • Épisode {nextEpisodeTarget.episode.episodeNumber}
                </div>
                {nextEpisodeTarget.episode.title && (
                  <div className="text-xs text-zinc-400 line-clamp-1">
                    {nextEpisodeTarget.episode.title}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setNextEpCountdown(null);
                    setHasStarted(false);
                    setShowEndScreen(true);
                  }}
                  className="flex-1 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={playNextEpisodeNow}
                  className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Lancer</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ÉCRAN DE FIN DE VIDÉO : GRILLE 2×2 DE FILMS / SÉRIES SIMILAIRES DANS LE LECTEUR */}
        {showEndScreen && !isAdActive && relatedItems.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-35 bg-black/92 backdrop-blur-sm p-2.5 flex flex-col justify-between gap-2 overflow-hidden"
          >
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-white">
                À regarder ensuite
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowEndScreen(false);
                  setHasStarted(true);
                  if (videoRef.current) {
                    videoRef.current.currentTime = 0;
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
              {relatedItems.slice(0, 4).map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    setShowEndScreen(false);
                    onSelectRelated(rec);
                  }}
                  className="relative rounded-lg overflow-hidden bg-[#141720] border border-white/10 hover:border-emerald-400/60 text-left group cursor-pointer"
                >
                  <img
                    src={rec.backdrop || rec.poster}
                    alt={rec.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-1.5">
                    <p className="text-[10px] font-bold text-white line-clamp-1">{rec.title}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* BANNIÈRES GLISSANTES HAUT & BAS 3× PAR VIDÉO (20s, CROIX À 5s, IMAGE+LIEN OU SCRIPT HTML/JS) */}
        <InPlayerOverlayAd
          mediaKey={`${media.id}_${selectedSeasonNumber}_${selectedEpisode?.episodeNumber || 0}`}
          isAdult={false}
          isVip={isVip}
          adConfig={adConfig}
          currentTime={currentTime}
          duration={duration}
          isPlaying={isPlaying}
          isAdActive={isAdActive}
          showControls={showControls}
          onOpenVip={onOpenVip}
        />

        {/* OVERLAY PUBLICITAIRE HAUT DU LECTEUR (SANS COUPURE — ACTIVABLE DEPUIS LE BACK-OFFICE) */}
        {showTopOverlayAd &&
          !isAdActive &&
          !showEndScreen &&
          !isVip &&
          adConfig?.enabled &&
          adConfig?.topOverlay?.enabled &&
          (adConfig.topOverlay.text || adConfig.topOverlay.imageUrl) && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute left-1/2 -translate-x-1/2 z-[60] pointer-events-auto w-[92%] max-w-[420px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-black/88 border border-amber-400/35 shadow-2xl backdrop-blur-md transition-all duration-300 ${
                showControls ? 'top-12' : 'top-3'
              }`}
            >
              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black uppercase shrink-0">
                AD
              </span>
              {adConfig.topOverlay.imageUrl && (
                <img
                  src={adConfig.topOverlay.imageUrl}
                  alt="Sponsor"
                  className="w-7 h-7 rounded-md object-cover shrink-0 border border-white/15"
                />
              )}
              <span className="text-[11px] font-semibold text-white/95 truncate flex-1">
                {adConfig.topOverlay.text}
              </span>
              {adConfig.topOverlay.linkText && (
                <a
                  href={adConfig.topOverlay.targetUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!adConfig.topOverlay?.targetUrl) {
                      e.preventDefault();
                      onOpenVip?.();
                    }
                  }}
                  className="px-2 py-0.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black text-[10px] font-black shrink-0 whitespace-nowrap"
                >
                  {adConfig.topOverlay.linkText}
                </a>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowTopOverlayAd(false);
                }}
                className="p-0.5 text-slate-400 hover:text-white cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {/* BANDEAU SPONSORISÉ DISCRET (PLEIN ÉCRAN & PAUSE — CONFIGURABLE DEPUIS LE BACK-OFFICE) */}
        {(isFullscreen || isUserPaused) &&
          !isAdActive &&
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
                  showControls || !hasStarted ? 'bottom-14' : 'bottom-4'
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

        {/* MINIMAL AD COUNTDOWN (BACK-OFFICE PRE-ROLL CONFIG) */}
        {isAdActive && !activeVastUrl && !isVip && adConfig?.enabled && (
          <div className="absolute inset-0 z-[50] bg-black/95 flex flex-col items-center justify-center p-4 text-center">
            {adConfig?.preRoll?.poster && (
              <img
                src={adConfig.preRoll.poster}
                alt={adConfig.preRoll.title || 'Publicité'}
                className="w-full max-w-[260px] h-24 object-cover rounded-xl mb-3 border border-white/15"
              />
            )}
            {adConfig?.preRoll?.title && (
              <p className="text-xs font-bold text-amber-300 mb-2 max-w-[260px] truncate">
                {adConfig.preRoll.title}
              </p>
            )}
            <div className="w-14 h-14 rounded-full border-4 border-amber-400/25 border-t-amber-400 flex items-center justify-center mb-3">
              <span className="text-lg font-black text-white">{adCountdown}</span>
            </div>
            <div className="flex items-center gap-2">
              {adConfig?.preRoll?.targetUrl && (
                <a
                  href={adConfig.preRoll.targetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-full bg-amber-400 text-black font-black text-xs shadow-lg active:scale-95 transition-transform"
                >
                  Découvrir
                </a>
              )}
              <button
                onClick={() => {
                  setIsAdActive(false);
                  if (videoRef.current) videoRef.current.play().catch(() => {});
                }}
                className="px-4 py-1.5 rounded-full bg-white text-black font-black text-xs shadow-lg active:scale-95 transition-transform cursor-pointer"
              >
                {canSkipAd || adCountdown <= 0 ? "Passer ▶" : `${adCountdown}s`}
              </button>
            </div>
          </div>
        )}

        {/* Aucune bannière superposée dans le lecteur : les bannières s'affichent proprement sous le lecteur */}
      </div>

      {/* Bannière promo déplacée proprement sous le lecteur (au-dessus du titre, jamais dans le lecteur) */}
      {!isVip && adConfig?.enabled && adConfig?.pauseBanner?.enabled && (
        <div className="w-full max-w-6xl mx-auto px-3.5 pt-2.5">
          <div className="rounded-xl bg-[#111622] border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-md">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[9px] font-black uppercase shrink-0">
                  PUB
                </span>
                <p className="text-[11px] font-extrabold text-white truncate">
                  {(adConfig.pauseBanner.title || 'Offre Spéciale Koda PRO').replace(/MovieBox/gi, 'Koda')}
                </p>
              </div>
              {adConfig.pauseBanner.subtitle && (
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  {adConfig.pauseBanner.subtitle.replace(/MovieBox/gi, 'Koda')}
                </p>
              )}
            </div>
            {adConfig.pauseBanner.targetUrl && (
              <a
                href={adConfig.pauseBanner.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-black text-[10px] font-black shrink-0"
              >
                {adConfig.pauseBanner.ctaText || 'Découvrir'}
              </a>
            )}
          </div>
        </div>
      )}

      {/* Bannière sous le lecteur volontairement retirée (les bannières restent dans les vidéos similaires et l'accueil) */}

      {/* Modale Cast sur TV */}
      <CastModal
        isOpen={isCastModalOpen}
        onClose={() => setIsCastModalOpen(false)}
        videoElement={videoRef.current}
        mediaTitle={media.title}
      />

      {/* 2. DÉTAILS SOUS LE LECTEUR : TITRE + INFO > + MÉTADONNÉES EN LIGNE */}
      <div className="px-3.5 pt-3 space-y-2.5 w-full max-w-6xl mx-auto">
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
          <span className="text-slate-300">{media.genres?.[0] || 'Action'}</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300">
            {isSeries
              ? availableSeasons.length > 0
                ? `${availableSeasons.length} ${availableSeasons.length > 1 ? 'Saisons' : 'Saison'}`
                : activeMedia.duration || '1 Saison'
              : activeMedia.duration && !/saison/i.test(activeMedia.duration)
              ? `Film • ${activeMedia.duration}`
              : 'Film'}
          </span>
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
            className={`flex-1 flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl text-[11px] font-bold active:scale-95 transition-all shrink-0 border ${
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

          {/* Bouton Icône Message / Commentaires */}
          <button
            onClick={() => {
              setActiveTab('commentaires');
              setTimeout(() => {
                commentsTabRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                if (currentUsername) commentInputRef.current?.focus();
              }, 120);
            }}
            className={`px-2.5 py-2 rounded-xl flex items-center gap-1 transition-all shrink-0 border active:scale-95 cursor-pointer ${
              activeTab === 'commentaires'
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-400/40'
                : 'bg-[#141a26] text-slate-200 border-white/10 hover:border-white/20'
            }`}
            title="Commentaires"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="text-[11px] font-bold">{totalCommentsCount}</span>
          </button>

          {/* Sélecteur de Version Audio (calibré : masque VF si le contenu est 100% VOSTFR et vice-versa) */}
          <div className="relative shrink-0">
            {hasVfAvailable && hasVostfrAvailable ? (
              <>
                <button
                  onClick={() => setShowLanguageMenu(!showLanguageMenu)}
                  className="flex items-center gap-1 py-2 px-2.5 rounded-xl bg-[#141a26] text-slate-200 text-[11px] font-bold border border-white/10 active:scale-95 transition-all cursor-pointer"
                >
                  <span>{selectedLanguage === 'VF' ? 'VF' : 'VOSTFR'}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {showLanguageMenu && (
                  <div className="absolute right-0 top-10 z-30 w-52 rounded-xl bg-[#121824] border border-white/15 p-1 shadow-2xl space-y-1 animate-fadeIn">
                    <button
                      onClick={() => {
                        setSelectedLanguage('VF');
                        setShowLanguageMenu(false);
                        showToast(
                          hasEpisodes && vfSeasonEpisodes.length > 0
                            ? `Version VF (${vfSeasonEpisodes.length} épisodes)`
                            : 'Version audio : VF (Français)'
                        );
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selectedLanguage === 'VF' ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span>VF (Français)</span>
                      {hasEpisodes && vfSeasonEpisodes.length > 0 && (
                        <span className={`text-[10px] font-black ${selectedLanguage === 'VF' ? 'text-black/80' : 'text-emerald-400'}`}>
                          {vfSeasonEpisodes.length} Éps
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setSelectedLanguage('VOSTFR');
                        setShowLanguageMenu(false);
                        showToast(
                          hasEpisodes && vostfrSeasonEpisodes.length > 0
                            ? `Version VOSTFR (${vostfrSeasonEpisodes.length} épisodes)`
                            : 'Version audio : VOSTFR (Sous-titré)'
                        );
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selectedLanguage === 'VOSTFR' ? 'bg-emerald-500 text-black' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span>VOSTFR (Sous-titré)</span>
                      {hasEpisodes && vostfrSeasonEpisodes.length > 0 && (
                        <span className={`text-[10px] font-black ${selectedLanguage === 'VOSTFR' ? 'text-black/80' : 'text-amber-300'}`}>
                          {vostfrSeasonEpisodes.length} Éps
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center py-2 px-2.5 rounded-xl bg-[#141a26] text-emerald-300 text-[11px] font-black border border-emerald-500/25">
                {hasVostfrAvailable && !hasVfAvailable ? 'VOSTFR' : 'VF'}
              </div>
            )}
          </div>
        </div>

        {/* SECTION SAISONS & ÉPISODES (SI SÉRIE OU DESSIN ANIMÉ EN SÉRIE) */}
        {hasEpisodes && (
          <div className="pt-2 pb-1 space-y-2.5 border-t border-white/10 mt-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 relative">
                {availableSeasons.length > 0 ? (
                  <div className="relative">
                    <button
                      onClick={() => setShowSeasonMenu(!showSeasonMenu)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#141a26] text-white text-xs font-black border border-white/15 active:scale-95 transition-all"
                    >
                      <span>{activeSeason?.title || `Saison ${activeSeason?.seasonNumber || 1}`}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
                    </button>

                    {showSeasonMenu && (
                      <div className="absolute left-0 top-9 z-40 min-w-[150px] rounded-xl bg-[#121824] border border-white/15 p-1 shadow-2xl space-y-1 animate-fadeIn">
                        {availableSeasons.map((season) => {
                          const sNum = season.seasonNumber || 1;
                          const isCurrent = (activeSeason?.seasonNumber || 1) === sNum;
                          return (
                            <button
                              key={`season-${sNum}`}
                              onClick={() => {
                                setSelectedSeasonNumber(sNum);
                                setShowSeasonMenu(false);
                                const firstEp = season.episodes?.[0];
                                if (firstEp) {
                                  setSelectedEpisode(firstEp);
                                  setHasStarted(false);
                                  setIsPlaying(false);
                                  setIsUserPaused(false);
                                  isUserPausedRef.current = false;
                                }
                              }}
                              className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                                isCurrent ? 'bg-emerald-500 text-black' : 'text-slate-200 hover:bg-white/10'
                              }`}
                            >
                              <span>{season.title || `Saison ${sNum}`}</span>
                              <span className={`text-[10px] ${isCurrent ? 'text-black/80' : 'text-slate-400'}`}>
                                {season.episodes?.length || 0} Éps
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-xs font-black text-white uppercase tracking-wider">
                    Épisodes
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-slate-300">
                  {calibratedEpisodes.length} Éps {hasVostfrAvailable && !hasVfAvailable ? 'VOSTFR' : selectedLanguage}
                </span>
                {selectedLanguage === 'VF' && vostfrSeasonEpisodes.length > vfSeasonEpisodes.length && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLanguage('VOSTFR');
                      showToast(`Passage en VOSTFR (${vostfrSeasonEpisodes.length} épisodes disponibles)`);
                    }}
                    className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-[10px] font-black text-amber-300 hover:bg-amber-500/25 active:scale-95 transition-all cursor-pointer"
                  >
                    +{vostfrSeasonEpisodes.length - vfSeasonEpisodes.length} en VOSTFR →
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {calibratedEpisodes.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDownloadFullSeason}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[10px] font-black active:scale-95 transition-all cursor-pointer"
                    title="Télécharger toute la saison en arrière-plan"
                  >
                    <Download className="w-3 h-3" />
                    <span>Tout S{selectedSeasonNumber} ({calibratedEpisodes.length})</span>
                  </button>
                )}
                <span className="text-[10px] font-semibold text-emerald-400">
                  Ép. {selectedEpisode?.episodeNumber || 1}
                </span>
              </div>
            </div>

            {/* Rangée horizontale scrollable d'épisodes (calibrée sur la langue sélectionnée) */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {calibratedEpisodes.map((ep) => {
                const isSelected = (selectedEpisode?.episodeNumber || 1) === ep.episodeNumber;
                return (
                  <button
                    key={ep.id}
                    onClick={() => {
                      scrollToPlayerTop();
                      setSelectedEpisode(ep);
                      setHasStarted(true);
                      setIsUserPaused(false);
                      isUserPausedRef.current = false;
                      setIsBuffering(true);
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

        {/* 4. ONGLETS : "Pour vous" & "Commentaires" */}
        <div ref={commentsTabRef} className="flex items-center gap-6 border-b border-white/10 pt-4">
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
            <span>Commentaires ({totalCommentsCount})</span>
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
            {activeTab === 'commentaires' && (
              <div className="absolute bottom-0 inset-x-0 h-0.5 bg-emerald-400 rounded-full" />
            )}
          </button>
        </div>

        {/* 5. CONTENU DES ONGLETS */}
        <div className="pt-2">
          {/* ONGLET 1: "POUR VOUS" (GRILLE À 3 COLONNES + BANNIÈRES STRATÉGIQUES APRÈS LIGNE 1, 4, 7) */}
          {activeTab === 'pour-vous' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {similarItems.map((item, idx) => {
                  const epCount = item.seasons?.[0]?.episodes?.length || (item.type === 'series' ? 4 : null);
                  return (
                    <React.Fragment key={item.id}>
                      <div
                        onClick={() => {
                          scrollToPlayerTop();
                          onSelectRelated(item);
                        }}
                        className="flex flex-col cursor-pointer group select-none active:scale-95 transition-transform"
                      >
                        <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#0d121c] shadow-lg border border-white/5">
                          <img
                            src={item.poster}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                          <div className="absolute top-1.5 inset-x-1.5 flex justify-center pointer-events-none">
                            <span className="px-1.5 py-0.5 rounded bg-black/75 border border-emerald-500/80 text-emerald-400 font-extrabold text-[8px] shadow-sm tracking-tight">
                              VF • VOSTFR
                            </span>
                          </div>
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
                        <div className="mt-1.5 px-0.5">
                          <h4 className="text-[11px] font-bold text-white line-clamp-1 group-hover:text-emerald-400 transition-colors">
                            {item.title}
                          </h4>
                          <p className="text-[9.5px] text-slate-400 line-clamp-1 mt-0.5">
                            {item.genres?.find((g) => g && !/^(vf|vostfr|hd|4k|streaming)$/i.test(g.trim())) ||
                        (item.category === 'anime' ? 'Animé' : item.type === 'series' ? 'Série' : 'Film')}
                          </p>
                        </div>
                      </div>
                      {(idx === 2 || (idx > 2 && (idx - 2) % 6 === 0)) && (
                        <div className="col-span-3">
                          <AdBannerSlot slotId="player_similar" adConfig={adConfig} isVip={isVip} className="px-0" />
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          {/* ONGLET 2: "COMMENTAIRES" (SYSTÈME RÉACTIF DE COMMENTAIRES) */}
          {activeTab === 'commentaires' && (
            <div className="space-y-4 pt-1">
              {/* Auth Gate OU Formulaire d'ajout de commentaire */}
              {!currentUsername ? (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#161e2e] to-[#0f1420] border border-emerald-500/25 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-white">
                        Inscrivez-vous gratuitement pour commenter
                      </h4>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        Connectez-vous ou créez un compte gratuit pour publier un avis et répondre aux autres membres.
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
                <form onSubmit={handleAddComment} className="p-3 rounded-2xl bg-[#121824] border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center text-[10px] font-black shrink-0">
                        {currentUsername.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-slate-200 truncate">{currentUsername}</span>
                    </div>
                    {!replyingTo && (
                      <div className="flex items-center gap-1 shrink-0">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setNewCommentRating(star)}
                            className="p-0.5 cursor-pointer"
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
                    )}
                  </div>

                  {replyingTo && (
                    <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-300">
                      <span className="flex items-center gap-1.5 truncate">
                        <CornerDownRight className="w-3 h-3 shrink-0" />
                        <span>Réponse à <strong>@{replyingTo.author}</strong></span>
                      </span>
                      <button type="button" onClick={() => setReplyingTo(null)} className="text-slate-300 hover:text-white cursor-pointer">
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
                      placeholder={replyingTo ? `Répondre à @${replyingTo.author}...` : 'Écrivez un commentaire...'}
                      className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="submit"
                      disabled={!newCommentText.trim()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs flex items-center justify-center shrink-0 active:scale-95 transition-all shadow-md cursor-pointer disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {/* Liste des vrais commentaires + réponses imbriquées */}
              <div className="space-y-2.5">
                {comments.length === 0 ? (
                  <p className="text-center py-6 text-xs text-slate-400">
                    Aucun commentaire pour le moment. Soyez le premier à donner votre avis !
                  </p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="p-3 rounded-2xl bg-[#0f141f] border border-white/5 space-y-2">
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
                          onClick={() => handleToggleLike(c.id)}
                          className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-emerald-400 cursor-pointer"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>{c.likes || 0}</span>
                        </button>
                      </div>

                      {Array.isArray(c.replies) && c.replies.length > 0 && (
                        <div className="pl-3 ml-2 border-l-2 border-emerald-500/25 space-y-2 pt-1">
                          {c.replies.map((rep) => (
                            <div key={rep.id} className="p-2.5 rounded-xl bg-black/30 border border-white/5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 flex items-center justify-center text-[9px] font-black shrink-0">
                                    {(rep.author || 'U').charAt(0).toUpperCase()}
                                  </div>
                                  <span className="text-[11px] font-bold text-white truncate">{rep.author}</span>
                                </div>
                                <span className="text-[9px] text-slate-500 shrink-0">
                                  {new Date(rep.createdAt).toLocaleDateString('fr-FR')}
                                </span>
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
                                  onClick={() => handleToggleLike(rep.id)}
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
          )}
        </div>
      </div>

      {/* MODAL ALERTE LIMITE GRATUITE / SAISON COMPLÈTE RÉSERVÉE KODA PRO */}
      {proDownloadModal && (() => {
        const rewardedQuota = checkRewardedDownloadQuota(3);
        const canWatchRewarded = proDownloadModal === 'daily_limit' && rewardedQuota.allowed;
        return (
          <div className="fixed inset-0 z-[135] bg-black/85 backdrop-blur-sm flex items-center justify-center p-5">
            <div className="w-full max-w-[345px] rounded-2xl bg-[#141722] border border-amber-400/35 p-5 space-y-4 text-center shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center mx-auto">
                <Crown className="w-6 h-6 fill-current" />
              </div>
              <h3 className="text-base font-black text-white leading-snug">
                {proDownloadModal === 'full_season'
                  ? 'Téléchargement complet réservé à Koda VIP'
                  : canWatchRewarded
                    ? `Quota quotidien atteint (${maxDailyDownloads}/${maxDailyDownloads})`
                    : 'Quota maximum du jour atteint'}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {proDownloadModal === 'full_season'
                  ? 'Le téléchargement complet d’une saison (séries & animés) en un clic est réservé aux membres Koda VIP.'
                  : canWatchRewarded
                    ? `Vous avez utilisé vos ${maxDailyDownloads} téléchargements gratuits du jour. Regardez une courte publicité pour débloquer ce téléchargement (${rewardedQuota.remaining}/${rewardedQuota.limit} bonus restant${rewardedQuota.remaining > 1 ? 's' : ''} aujourd’hui), ou passez VIP illimité.`
                    : `Vous avez utilisé tous vos téléchargements gratuits et bonus pub d’aujourd’hui. Revenez demain ou passez en mode Koda VIP pour des téléchargements illimités sans publicité !`}
              </p>
              <div className="space-y-2.5 pt-1">
                {canWatchRewarded && (
                  <button
                    type="button"
                    onClick={() => {
                      setProDownloadModal(null);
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
                    setProDownloadModal(null);
                    if (!currentUsername && !commercializationEnabled && onOpenAuth) {
                      onOpenAuth('register');
                    } else {
                      onOpenVip?.();
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-black text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  <Crown className="w-4 h-4 fill-current" />
                  <span>
                    {!currentUsername && !commercializationEnabled
                      ? 'Créer un compte gratuit (VIP illimité)'
                      : 'Passer à Koda Pro VIP'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setProDownloadModal(null)}
                  className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-bold cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PUBLICITÉ VIDÉO RÉCOMPENSÉE PLEIN ÉCRAN (Débloque 1 téléchargement après visionnage 100% vérifié + secours Afrique 300x250) */}
      {showRewardedDownloadAd && (
        <RewardedVastOverlay
          vastTagUrl={
            (adConfig as any)?.proStrategy?.exoClickMainstream?.verticalVastTagUrl?.trim() ||
            'https://s.magsrv.com/v1/vast.php?idzone=6154266'
          }
          fallbackVastTagUrl={
            (adConfig as any)?.proStrategy?.exoClickMainstream?.vastTagUrl?.trim() ||
            'https://s.magsrv.com/v1/vast.php?idz=6154254'
          }
          fallbackBannerZoneId="6154262"
          fallbackBannerSeconds={10}
          refererUrl="https://app.koda-app.site/"
          rewardLabel="+1 téléchargement débloqué !"
          onRewardGranted={() => {
            setShowRewardedDownloadAd(false);
            recordDailyRewardedDownload(activeDownloadKey);
            showToast('🎁 Publicité validée ! Téléchargement débloqué.');
            void handleDownload(true);
          }}
          onClose={() => {
            setShowRewardedDownloadAd(false);
            showToast('Patientez jusqu’à la fin de la publicité pour débloquer le téléchargement.');
          }}
        />
      )}

      {/* MODAL COMPTE GRATUIT REQUIS POUR TÉLÉCHARGER */}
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
                : "L'inscription est gratuite et prend 10 secondes. Regardez ensuite vos films, séries et animés même sans connexion !"}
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
