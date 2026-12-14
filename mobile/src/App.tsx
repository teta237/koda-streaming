import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { MediaItem, Episode, AdConfig, SubscriptionPlan } from './types';
import {
  fetchAllCatalog,
  fetchMediaById,
  subscribeToLiveCatalog,
  getEmbeddedSeedCatalog,
  fetchSubscriptionPlans,
  pingBackOffice,
  fetchLiveAdConfig,
  getCachedAdConfig,
  subscribeToLiveAnnouncements,
  fetchActiveInAppAnnouncements,
  DEFAULT_VIP_PLANS,
  getAdultPinKey,
  fetchAdultPinStatus,
  AdultVideoItem,
  AdultPinStatusResponse
} from './services/api';
import { initNativePushNotifications } from './services/pushNotifications';
import {
  checkOtaUpdate,
  applyOtaUpdate,
  OtaUpdateInfo,
  checkApkUpdate,
  installApkUpdate,
  ApkUpdateInfo,
  CURRENT_APK_VERSION,
} from './services/otaUpdate';
import { getBaseApiUrl } from './services/api';
import { OnboardingScreen } from './components/OnboardingScreen';

// Critical initial-screen UI loaded eagerly; heavy route screens lazy-loaded to slash startup JS parse time
import { Header } from './components/Header';
import { BottomNavBar, TabType } from './components/BottomNavBar';
import { HomeScreen } from './screens/HomeScreen';
import { subscribeActiveDownloads } from './services/videoDownloader';
import { getOfflineDownloads } from './services/downloadsDb';
import { EndOfPlayModal } from './components/EndOfPlayModal';
import { AccountDrawer, AuthUser } from './components/AccountDrawer';
import { SideNavigationDrawer } from './components/SideNavigationDrawer';
import { AdultZoneGateModal } from './components/AdultZoneGateModal';
import { NotificationsDrawer, AppNotificationItem } from './components/NotificationsDrawer';
import {
  PushNotificationBanner,
  InAppAnnouncementModal,
  PushNotificationPayload,
  InAppAnnouncementPayload
} from './components/MobileAnnouncements';

const ExploreScreen = lazy(() => import('./screens/ExploreScreen').then((m) => ({ default: m.ExploreScreen })));
const PlatformCatalogScreen = lazy(() => import('./screens/PlatformCatalogScreen').then((m) => ({ default: m.PlatformCatalogScreen })));
const SubscriptionsScreen = lazy(() => import('./screens/SubscriptionsScreen').then((m) => ({ default: m.SubscriptionsScreen })));
const MyListScreen = lazy(() => import('./screens/MyListScreen').then((m) => ({ default: m.MyListScreen })));
const DownloadsScreen = lazy(() => import('./screens/DownloadsScreen').then((m) => ({ default: m.DownloadsScreen })));
const MediaOverviewScreen = lazy(() => import('./screens/MediaOverviewScreen').then((m) => ({ default: m.MediaOverviewScreen })));
const MediaDetailScreen = lazy(() => import('./screens/MediaDetailScreen').then((m) => ({ default: m.MediaDetailScreen })));
const ShortDramaDetailScreen = lazy(() => import('./screens/ShortDramaDetailScreen').then((m) => ({ default: m.ShortDramaDetailScreen })));
const DramaShortsScreen = lazy(() => import('./screens/DramaShortsScreen').then((m) => ({ default: m.DramaShortsScreen })));
const ShortsHomeScreen = lazy(() => import('./screens/ShortsHomeScreen').then((m) => ({ default: m.ShortsHomeScreen })));
const NativeMovieBoxPlayer = lazy(() => import('./components/NativeMovieBoxPlayer').then((m) => ({ default: m.NativeMovieBoxPlayer })));
const TvShowsScreen = lazy(() => import('./screens/TvShowsScreen').then((m) => ({ default: m.TvShowsScreen })));
const AdultZoneScreen = lazy(() => import('./screens/AdultZoneScreen').then((m) => ({ default: m.AdultZoneScreen })));
const AdultVideoDetailScreen = lazy(() => import('./screens/AdultVideoDetailScreen').then((m) => ({ default: m.AdultVideoDetailScreen })));

const LazyRouteFallback: React.FC = () => (
  <div className="w-full h-full min-h-[50vh] flex items-center justify-center bg-black">
    <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white animate-spin" />
  </div>
);

export const App: React.FC = () => {
  // Navigation State
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('koda_onboarding_done');
    } catch {
      return false;
    }
  });
  const [otaUpdate, setOtaUpdate] = useState<OtaUpdateInfo | null>(null);
  const [isApplyingOta, setIsApplyingOta] = useState<boolean>(false);
  const [otaError, setOtaError] = useState<string | null>(null);
  const [apkUpdate, setApkUpdate] = useState<ApkUpdateInfo | null>(null);
  const [isDownloadingApk, setIsDownloadingApk] = useState<boolean>(false);
  const [apkDownloadProgress, setApkDownloadProgress] = useState<number>(0);
  const [apkDownloadError, setApkDownloadError] = useState<string | null>(null);
  const [isDeviceBlocked, setIsDeviceBlocked] = useState<boolean>(false);
  const [maintenanceInfo, setMaintenanceInfo] = useState<{ active: boolean; message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [activeDownloadsCount, setActiveDownloadsCount] = useState<number>(0);
  const [completedDownloadsCount, setCompletedDownloadsCount] = useState<number>(() =>
    getOfflineDownloads().length
  );

  useEffect(() => {
    return subscribeActiveDownloads((list) => {
      setActiveDownloadsCount(list.length);
      setCompletedDownloadsCount(getOfflineDownloads().length);
    });
  }, []);
  const [isAccountDrawerOpen, setIsAccountDrawerOpen] = useState<boolean>(false);
  const [isSideMenuOpen, setIsSideMenuOpen] = useState<boolean>(false);
  const [adultPinStatus, setAdultPinStatus] = useState<AdultPinStatusResponse>({
    hasPin: false,
    adultZoneEnabled: true,
    proOnly: false,
    freeVideoLimit: 3,
  });
  const [adultGateStep, setAdultGateStep] = useState<'pin' | 'age' | null>(null);
  const [isAdultUnlocked, setIsAdultUnlocked] = useState<boolean>(false);
  const [selectedAdultVideo, setSelectedAdultVideo] = useState<AdultVideoItem | null>(null);
  const [adultSimilarFallback, setAdultSimilarFallback] = useState<AdultVideoItem[]>([]);
  const mainRef = useRef<HTMLElement | null>(null);
  const [selectedMediaDetail, setSelectedMediaDetail] = useState<MediaItem | null>(null);
  const [overviewMedia, setOverviewMedia] = useState<MediaItem | null>(null);
  const [selectedPlatformId, setSelectedPlatformId] = useState<string | null>(null);
  const [selectedShortDetail, setSelectedShortDetail] = useState<MediaItem | null>(null);
  const [selectedShortDrama, setSelectedShortDrama] = useState<MediaItem | null>(null);

  // Always reset scroll position of <main> to the top when opening any movie, series, drama, or tab
  useEffect(() => {
    const resetScroll = () => {
      if (mainRef.current) {
        mainRef.current.scrollTop = 0;
      }
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    resetScroll();
    const raf = requestAnimationFrame(resetScroll);
    return () => cancelAnimationFrame(raf);
  }, [activeTab, selectedMediaDetail?.id, overviewMedia?.id, selectedPlatformId, selectedShortDetail?.id, selectedShortDrama?.id]);
  const [selectedShortEpisodeNum, setSelectedShortEpisodeNum] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  const isDramaShort = useCallback((m: MediaItem) => {
    const t = (m.title || '').toLowerCase();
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
      g.some((x) => ['short drama', 'drama short', 'shorts', 'short', 'dramabox', 'dramawave', 'netshort', 'mini-série', 'vertical', 'flextv', 'reelshort'].includes(x)) ||
      Boolean(m.isShortDrama) ||
      t.includes('drama') ||
      t.includes('ceo') ||
      t.includes('heiress') ||
      t.includes('billionaire') ||
      t.includes('wedding takeover') ||
      t.includes('operation love')
    );
  }, []);

  const openMediaOverview = useCallback((item: MediaItem) => {
    if (isDramaShort(item)) {
      setSelectedShortDetail(item);
    } else {
      setSelectedMediaDetail(null);
      setResumeAutoPlay(false);
      setOverviewMedia(item);
    }
  }, [isDramaShort]);

  // Player State
  const [playingMedia, setPlayingMedia] = useState<MediaItem | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<Episode | undefined>(undefined);
  const [playingRelatedItems, setPlayingRelatedItems] = useState<MediaItem[]>([]);
  const [showEndOfPlay, setShowEndOfPlay] = useState<boolean>(false);

  // Data State (initialized immediately from embedded lightweight seed so app never starts blank)
  const [catalog, setCatalog] = useState<MediaItem[]>(() => getEmbeddedSeedCatalog());
  const [vipPlans, setVipPlans] = useState<SubscriptionPlan[]>(DEFAULT_VIP_PLANS);
  const [serverStatus, setServerStatus] = useState<{ ok: boolean; message: string; latencyMs: number }>({
    ok: false,
    message: 'Connecting...',
    latencyMs: 0,
  });

  // VIP State (Zero Ads, 4K unlocked) + Auth User (48h Free VIP Trial on Register)
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('koda_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [resumeAutoPlay, setResumeAutoPlay] = useState<boolean>(false);
  const [showAuthReminder, setShowAuthReminder] = useState<boolean>(false);
  const [previousTab, setPreviousTab] = useState<TabType>('home');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<AppNotificationItem[]>(() => {
    try {
      const saved = localStorage.getItem('koda_notifications');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const pushAppNotification = (item: Omit<AppNotificationItem, 'id' | 'createdAt' | 'read'> & { id?: string }) => {
    setNotifications((prev) => {
      const id = item.id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (prev.some((n) => n.id === id)) return prev;
      const next: AppNotificationItem[] = [
        {
          id,
          title: item.title,
          body: item.body,
          type: item.type,
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ].slice(0, 50);
      try {
        localStorage.setItem('koda_notifications', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const [isVipManual, setIsVipManual] = useState<boolean>(() => {
    try {
      return localStorage.getItem('swimbox_is_vip') === 'true';
    } catch {
      return false;
    }
  });
  const isVip = Boolean(authUser?.vipActive) || isVipManual;
  const adultPinKey = getAdultPinKey(authUser?.id);

  useEffect(() => {
    fetchAdultPinStatus(adultPinKey)
      .then((st) => setAdultPinStatus(st))
      .catch(() => {});
  }, [adultPinKey]);

  const openAdultZoneFlow = useCallback(async () => {
    setSelectedMediaDetail(null);
    setOverviewMedia(null);
    setSelectedPlatformId(null);
    if (isAdultUnlocked) {
      setActiveTab('adult');
      return;
    }
    const st = await fetchAdultPinStatus(adultPinKey);
    setAdultPinStatus(st);
    if (!st.adultZoneEnabled) return;
    setAdultGateStep('pin');
  }, [adultPinKey, isAdultUnlocked]);

  const [bannedInfo, setBannedInfo] = useState<{ status: 'banned' | 'suspended'; reason: string } | null>(null);

  useEffect(() => {
    if (!authUser?.id) {
      setBannedInfo(null);
      return;
    }
    const syncAccount = () => {
      const base = getBaseApiUrl();
      fetch(`${base}/api/auth/me?userId=${encodeURIComponent(authUser.id)}`)
        .then(async (r) => {
          if (r.status === 404) {
            setAuthUser(null);
            setBannedInfo(null);
            try {
              localStorage.removeItem('koda_auth_user');
            } catch {}
            return;
          }
          const d = await r.json();
          if (d?.success && d.user) {
            setAuthUser(d.user);
            try {
              localStorage.setItem('koda_auth_user', JSON.stringify(d.user));
            } catch {}
            if (d.user.status === 'banned' || d.user.status === 'suspended') {
              setBannedInfo({
                status: d.user.status,
                reason: d.user.banReason || 'Votre accès a été restreint par l\'administrateur Koda.',
              });
              pushAppNotification({
                id: `ban_${d.user.id}_${d.user.status}`,
                title: d.user.status === 'banned' ? 'Compte banni' : 'Compte suspendu',
                body: d.user.banReason || 'Votre compte n\'a plus accès à l\'application Koda.',
                type: 'info',
              });
            } else {
              setBannedInfo(null);
            }
          }
        })
        .catch(() => {});
    };
    syncAccount();
    const timer = setInterval(syncAccount, 25000);
    return () => clearInterval(timer);
  }, [authUser?.id]);

  useEffect(() => {
    if (authUser) {
      setShowAuthReminder(false);
      return;
    }
    const t = setTimeout(() => {
      if (!authUser && !showOnboarding) setShowAuthReminder(true);
    }, 40000);
    return () => clearTimeout(t);
  }, [authUser, showOnboarding]);

  const setIsVip = setIsVipManual;

  const toggleVip = () => {
    setIsVip((prev) => {
      const next = !prev;
      localStorage.setItem('swimbox_is_vip', String(next));
      return next;
    });
  };

  // Local Storage: Favorites & History
  const [favorites, setFavorites] = useState<MediaItem[]>(() => {
    try {
      const saved = localStorage.getItem('swimbox_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [history, setHistory] = useState<{ item: MediaItem; progressPercent: number; timestamp: number }[]>(() => {
    try {
      const saved = localStorage.getItem('swimbox_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [serverAdConfig, setServerAdConfig] = useState<any>(() => getCachedAdConfig());

  // Live Push & In-App Announcements State
  const [activePushNotification, setActivePushNotification] = useState<PushNotificationPayload | null>(null);
  const [activeInAppAnnouncement, setActiveInAppAnnouncement] = useState<InAppAnnouncementPayload | null>(null);
  const [pendingPushMediaId, setPendingPushMediaId] = useState<string | null>(null);
  const catalogRef = useRef<MediaItem[]>(catalog);
  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);

  const openMediaFromNotification = useCallback((found: MediaItem) => {
    setShowOnboarding(false);
    if (isDramaShort(found)) {
      setSelectedShortDetail(found);
      setSelectedShortDrama(null);
      setSelectedMediaDetail(null);
      setPlayingMedia(null);
      setActiveTab('shorts');
    } else {
      setSelectedMediaDetail(found);
      setSelectedShortDetail(null);
      setSelectedShortDrama(null);
      setPlayingMedia(null);
    }
    setActivePushNotification(null);
    setActiveInAppAnnouncement(null);
  }, []);

  // Resolve any cold-start push tap once catalog loads or via direct API fetch
  useEffect(() => {
    if (!pendingPushMediaId) return;
    const targetId = pendingPushMediaId;
    const found = catalog.find(
      (m) =>
        m.id === targetId ||
        m.id === `fs-${targetId}` ||
        m.id === targetId.replace(/^fs-/, '') ||
        m.title.toLowerCase() === targetId.toLowerCase()
    );
    if (found) {
      setPendingPushMediaId(null);
      openMediaFromNotification(found);
      return;
    }
    fetchMediaById(targetId).then((fetched) => {
      if (fetched) {
        setPendingPushMediaId(null);
        openMediaFromNotification(fetched);
      }
    }).catch(() => {});
  }, [pendingPushMediaId, catalog, openMediaFromNotification]);

  // Handler: When user clicks on an external OS push, in-app banner, or drawer item
  const handleAnnouncementAction = useCallback((announcement: PushNotificationPayload | InAppAnnouncementPayload) => {
    // 0a. Native APK Update push tap -> immediately prompt user to download & install APK
    if ((announcement.actionType as string) === 'apk_update') {
      setActivePushNotification(null);
      setActiveInAppAnnouncement(null);
      checkApkUpdate(true).then((info) => {
        if (info) setApkUpdate(info);
      }).catch(() => {});
      return;
    }

    // 0b. OTA Web Bundle Update push tap -> install silently in background
    if ((announcement.actionType as string) === 'ota_update') {
      setActivePushNotification(null);
      setActiveInAppAnnouncement(null);
      checkOtaUpdate().then((info) => {
        if (info && info.updateAvailable) {
          setOtaUpdate(info);
          setIsApplyingOta(true);
          applyOtaUpdate(info)
            .catch(() => {})
            .finally(() => setIsApplyingOta(false));
        }
      }).catch(() => {});
      return;
    }

    // 1. Direct Media Redirect (Film, Série ou Short Drama)
    if (announcement.actionType === 'media' && announcement.targetMediaId) {
      const targetId = announcement.targetMediaId;
      const list = catalogRef.current;
      const found = list.find(
        (m) =>
          m.id === targetId ||
          m.id === `fs-${targetId}` ||
          m.id === targetId.replace(/^fs-/, '') ||
          m.title.toLowerCase().includes(targetId.toLowerCase())
      );

      if (found) {
        openMediaFromNotification(found);
        return;
      }

      // Cold-start fallback: catalog not loaded yet -> queue pending deep link & fetch directly
      setPendingPushMediaId(targetId);
      setActivePushNotification(null);
      setActiveInAppAnnouncement(null);
      fetchMediaById(targetId).then((fetched) => {
        if (fetched) {
          setPendingPushMediaId(null);
          openMediaFromNotification(fetched);
        }
      }).catch(() => {});
      return;
    }

    // 2. Tab Navigation Redirect (ex: 'home', 'shorts', 'movies', 'tv', 'vip', 'explore')
    if (announcement.actionType === 'tab' && announcement.targetTab) {
      const tab = announcement.targetTab.toLowerCase() as TabType;
      if (['home', 'shorts', 'movies', 'tv', 'explore', 'vip', 'mylist', 'downloads'].includes(tab)) {
        setActiveTab(tab);
        setSelectedMediaDetail(null);
        setSelectedShortDetail(null);
        setSelectedShortDrama(null);
        setPlayingMedia(null);
        setActivePushNotification(null);
        setActiveInAppAnnouncement(null);
        return;
      }
    }

    // 3. External URL link
    if (announcement.actionType === 'url' && announcement.targetUrl) {
      window.open(announcement.targetUrl, '_blank', 'noopener,noreferrer');
      setActivePushNotification(null);
      setActiveInAppAnnouncement(null);
      return;
    }

    // Default dismiss
    setActivePushNotification(null);
    setActiveInAppAnnouncement(null);
  }, [openMediaFromNotification]);

  // Real-time synchronization with Firebase Firestore & Back-Office
  useEffect(() => {
    // 1. Subscribe to live Firestore updates
    const unsubscribe = subscribeToLiveCatalog((items) => {
      setCatalog(items);
      setServerStatus((prev) => ({
        ok: true,
        message: items.length > 0 ? `En direct (${items.length} vidéos)` : 'En direct (Catalogue vide)',
        latencyMs: prev.latencyMs || 15
      }));
    });

    // 2. Subscribe to instant Push Notifications & In-App Announcements via SSE from Back-Office
    const resolvePushThumb = (p: { imageUrl?: string; targetMediaId?: string }) => {
      if (p.imageUrl && p.imageUrl.trim()) return p.imageUrl.trim();
      if (p.targetMediaId) {
        const found = catalogRef.current.find(
          (m) =>
            m.id === p.targetMediaId ||
            m.id === `fs-${p.targetMediaId}` ||
            m.id === p.targetMediaId?.replace(/^fs-/, '')
        );
        return found?.poster || found?.backdrop || '';
      }
      return '';
    };

    const markInAppSeen = (annId?: string) => {
      if (!annId) return;
      try {
        const raw = localStorage.getItem('koda_seen_inapp_ids');
        const arr: string[] = raw ? JSON.parse(raw) : [];
        if (!arr.includes(annId)) {
          arr.push(annId);
          localStorage.setItem('koda_seen_inapp_ids', JSON.stringify(arr.slice(-50)));
        }
      } catch {}
    };

    const isInAppAlreadySeen = (annId?: string): boolean => {
      if (!annId) return false;
      try {
        const raw = localStorage.getItem('koda_seen_inapp_ids');
        const arr: string[] = raw ? JSON.parse(raw) : [];
        return arr.includes(annId);
      } catch {
        return false;
      }
    };

    const handleIncomingPush = (push: any) => {
      if (push?.actionType === 'apk_update') {
        checkApkUpdate().then((info) => {
          setApkUpdate(info);
        }).catch(() => {});
        return;
      }
      if (push?.actionType === 'ota_update') {
        checkOtaUpdate().then((info) => {
          setOtaUpdate(info);
        }).catch(() => {});
        return;
      }
      const img = resolvePushThumb(push);
      const enriched = { ...push, imageUrl: img || push.imageUrl };
      setActivePushNotification(enriched);
      pushAppNotification({
        id: push.id || `push_${Date.now()}`,
        title: push.title || 'Koda',
        body: push.body || '',
        type: push.targetMediaId ? 'media' : 'info',
        imageUrl: img || undefined,
        actionType: push.actionType,
        targetMediaId: push.targetMediaId,
        targetUrl: push.targetUrl,
        targetTab: push.targetTab,
      });
    };

    const unsubscribeAnnouncements = subscribeToLiveAnnouncements(
      handleIncomingPush,
      (inApp) => {
        // Only show live Back-Office announcement when triggered
        markInAppSeen(inApp?.id);
        setActiveInAppAnnouncement(inApp);
      },
      () => {
        checkApkUpdate().then((info) => setApkUpdate(info)).catch(() => {});
      },
      () => {
        checkOtaUpdate().then((info) => setOtaUpdate(info)).catch(() => {});
      },
      (cfg) => {
        if (cfg) setServerAdConfig(cfg);
      }
    );

    // 2b. Register native Android/iOS FCM push notifications (when running in Capacitor)
    let cleanupNativePush: (() => void) | undefined;
    initNativePushNotifications(
      (push) => {
        handleIncomingPush({
          id: push.id || `push-${Date.now()}`,
          title: push.title || 'Koda',
          body: push.body || '',
          imageUrl: push.imageUrl,
          actionType: (push.actionType as any) || (push.targetMediaId ? 'media' : 'none'),
          targetMediaId: push.targetMediaId,
          targetUrl: push.targetUrl,
          targetTab: push.targetTab,
        });
      },
      (tapPush) => handleAnnouncementAction({
        id: tapPush.id || `push-${Date.now()}`,
        title: tapPush.title || 'Koda',
        body: tapPush.body || '',
        imageUrl: tapPush.imageUrl,
        actionType: (tapPush.actionType as any) || (tapPush.targetMediaId ? 'media' : 'none'),
        targetMediaId: tapPush.targetMediaId,
        targetUrl: tapPush.targetUrl,
        targetTab: tapPush.targetTab,
      })
    ).then((cleanup) => {
      cleanupNativePush = cleanup;
    });

    // Bridge for native KodaFirebaseMessagingService custom DramaBox notification taps
    const handleNativeNotifTap = (tapPush: any) => {
      if (!tapPush) return;
      handleAnnouncementAction({
        id: tapPush.id || `push-native-${Date.now()}`,
        title: tapPush.title || 'Koda',
        body: tapPush.body || '',
        imageUrl: tapPush.imageUrl || undefined,
        actionType: (tapPush.actionType as any) || (tapPush.targetMediaId ? 'media' : tapPush.targetTab ? 'tab' : 'none'),
        targetMediaId: tapPush.targetMediaId || undefined,
        targetUrl: tapPush.targetUrl || undefined,
        targetTab: tapPush.targetTab || undefined,
      });
    };
    (window as any).__kodaOnNativeNotificationTap = handleNativeNotifTap;
    if ((window as any).__kodaPendingNotificationTap) {
      const pending = (window as any).__kodaPendingNotificationTap;
      (window as any).__kodaPendingNotificationTap = null;
      setTimeout(() => handleNativeNotifTap(pending), 350);
    }

    // Initial check for active in-app announcements: show ONLY once per announcement ID (first open or new Back-Office trigger)
    fetchActiveInAppAnnouncements().then((list) => {
      if (list && list.length > 0) {
        const firstUnseen = list.find((a) => !isInAppAlreadySeen(a.id));
        if (firstUnseen) {
          markInAppSeen(firstUnseen.id);
          setActiveInAppAnnouncement(firstUnseen);
        }
      }
    }).catch(() => {});

    // 3. Fetch VIP plans and live ad configuration from back-office
    fetchSubscriptionPlans().then((plans) => setVipPlans(plans));
    fetchLiveAdConfig().then((cfg) => {
      if (cfg) setServerAdConfig(cfg);
    });
    checkOtaUpdate().then((info) => {
      setOtaUpdate(info);
    });
    checkApkUpdate().then((info) => {
      setApkUpdate(info);
    });
    pingBackOffice().then((status) => setServerStatus((prev) => (prev.ok ? prev : status)));

    const handleAppResume = () => {
      if (document.visibilityState === 'visible' || !document.hidden) {
        fetchLiveAdConfig().then((cfg) => { if (cfg) setServerAdConfig(cfg); }).catch(() => {});
        checkApkUpdate().then((info) => setApkUpdate(info)).catch(() => {});
        checkOtaUpdate().then((info) => setOtaUpdate(info)).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleAppResume);
    window.addEventListener('focus', handleAppResume);

    const interval = setInterval(async () => {
      const status = await pingBackOffice();
      setServerStatus((prev) => (prev.ok ? { ...status, message: prev.message } : status));
    }, 20000);
    const otaInterval = setInterval(() => {
      fetchLiveAdConfig().then((cfg) => { if (cfg) setServerAdConfig(cfg); }).catch(() => {});
      checkOtaUpdate().then((info) => {
        setOtaUpdate((prev) => (info ? (prev?.publishedAt === info.publishedAt ? prev : info) : null));
      });
      checkApkUpdate().then((info) => {
        setApkUpdate(info);
      });
    }, 60000);

    return () => {
      unsubscribe();
      unsubscribeAnnouncements();
      if (cleanupNativePush) cleanupNativePush();
      document.removeEventListener('visibilitychange', handleAppResume);
      window.removeEventListener('focus', handleAppResume);
      clearInterval(interval);
      clearInterval(otaInterval);
    };
  }, []); // Run ONCE on mount — do not put dynamic handlers in dependency array!

  // Live Telemetry Heartbeat + Remote Back-Office Control (Online count, IP, Device, Watching, Block, Commands)
  useEffect(() => {
    let deviceId = '';
    try {
      deviceId = localStorage.getItem('koda_device_id') || '';
      if (!deviceId) {
        deviceId = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem('koda_device_id', deviceId);
      }
    } catch {
      deviceId = 'dev_anon_' + Date.now().toString(36);
    }

    const sendHeartbeat = async () => {
      try {
        const base = getBaseApiUrl();
        const activeMedia = playingMedia || selectedMediaDetail || selectedShortDrama || selectedShortDetail;
        const screenLabel = playingMedia
          ? `Lecture: ${playingMedia.title}`
          : selectedShortDrama
            ? `Drama: ${selectedShortDrama.title}`
            : selectedMediaDetail
              ? `Fiche: ${selectedMediaDetail.title}`
              : activeTab === 'movies'
                ? 'Films'
                : activeTab === 'tv'
                  ? 'Séries'
                  : activeTab === 'shorts'
                    ? 'Drama'
                    : activeTab === 'vip'
                      ? 'VIP'
                      : 'Accueil';

        const resp = await fetch(`${base}/api/analytics/ping`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId,
            appVersion: CURRENT_APK_VERSION,
            screen: screenLabel,
            mediaId: activeMedia?.id || undefined,
            mediaTitle: activeMedia?.title || undefined,
            mediaType: activeMedia?.type || undefined,
            episodeNumber: playingEpisode?.episodeNumber || selectedShortEpisodeNum || undefined,
            activity: playingMedia || selectedShortDrama ? 'streaming' : 'browsing',
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.blocked) setIsDeviceBlocked(true);
          else setIsDeviceBlocked(false);

          if (data?.command === 'clear_cache') {
            localStorage.removeItem('swimbox_firestore_catalog_cache');
            window.location.reload();
          } else if (data?.command === 'refresh_catalog') {
            fetchAllCatalog().then((items) => {
              if (items.length > 0) setCatalog(items);
            });
          }
        }
      } catch {}
    };

    const checkMaintenance = async () => {
      try {
        const base = getBaseApiUrl();
        const r = await fetch(`${base}/api/app-config?t=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) {
          const d = await r.json();
          if (d?.config?.maintenanceMode) {
            setMaintenanceInfo({
              active: true,
              message: d.config.maintenanceMessage || 'Maintenance en cours. Revenez dans quelques instants.',
            });
          } else {
            setMaintenanceInfo(null);
          }
        }
      } catch {}
    };

    sendHeartbeat();
    checkMaintenance();
    const hbTimer = setInterval(sendHeartbeat, 20000);
    const maintTimer = setInterval(checkMaintenance, 45000);
    return () => {
      clearInterval(hbTimer);
      clearInterval(maintTimer);
    };
  }, [activeTab, playingMedia?.id, selectedMediaDetail?.id, selectedShortDrama?.id, selectedShortDetail?.id, playingEpisode?.episodeNumber, selectedShortEpisodeNum]);

  // Hardware Back Button handler for Android (mirrors in-app Back button instead of exiting app)
  useEffect(() => {
    (window as any).__kodaHandleBack = () => {
      if (adultGateStep) {
        setAdultGateStep(null);
        return true;
      }
      if (isSideMenuOpen) {
        setIsSideMenuOpen(false);
        return true;
      }
      if (isAccountDrawerOpen) {
        setIsAccountDrawerOpen(false);
        return true;
      }
      if (playingMedia) {
        setPlayingMedia(null);
        return true;
      }
      if (selectedAdultVideo) {
        setSelectedAdultVideo(null);
        return true;
      }
      if (selectedShortDrama) {
        setSelectedShortDrama(null);
        return true;
      }
      if (selectedShortDetail) {
        setSelectedShortDetail(null);
        return true;
      }
      if (selectedMediaDetail) {
        setSelectedMediaDetail(null);
        setResumeAutoPlay(false);
        return true;
      }
      if (overviewMedia) {
        setOverviewMedia(null);
        return true;
      }
      if (selectedPlatformId) {
        setSelectedPlatformId(null);
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    };
    return () => {
      delete (window as any).__kodaHandleBack;
    };
  }, [adultGateStep, isSideMenuOpen, isAccountDrawerOpen, playingMedia, selectedAdultVideo, selectedShortDrama, selectedShortDetail, selectedMediaDetail, overviewMedia, selectedPlatformId, activeTab]);

  // Always scroll to top when opening any movie, series, short, or switching tabs
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [selectedMediaDetail?.id, selectedAdultVideo?.id, overviewMedia?.id, selectedShortDetail?.id, selectedShortDrama?.id, selectedPlatformId, activeTab]);

  // Favorite toggle
  const isFavorite = (item: MediaItem) => favorites.some((f) => f.id === item.id);
  const handleToggleFavorite = useCallback((item: MediaItem) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === item.id);
      let updated;
      if (exists) {
        updated = prev.filter((f) => f.id !== item.id);
      } else {
        updated = [item, ...prev];
      }
      localStorage.setItem('swimbox_favorites', JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Launch / Resume Media directly in real player on its dedicated page
  const handlePlayMedia = useCallback((media: MediaItem, episode?: Episode) => {
    // Record in history
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.item.id !== media.id);
      const updated = [{ item: media, progressPercent: 25, timestamp: Date.now() }, ...filtered].slice(0, 15);
      localStorage.setItem('swimbox_history', JSON.stringify(updated));
      return updated;
    });

    if (isDramaShort(media)) {
      setSelectedShortDetail(null);
      setSelectedMediaDetail(null);
      setSelectedShortDrama(media);
      setSelectedShortEpisodeNum(episode?.episodeNumber || 1);
      setActiveTab('shorts');
      return;
    }

    setSelectedShortDetail(null);
    setSelectedShortDrama(null);
    setActiveTab(media.type === 'series' ? 'tv' : 'movies');
    setResumeAutoPlay(true);
    setSelectedMediaDetail(media);
  }, [isDramaShort]);

  // Ad Config (Disabled if VIP, strictly gated by global Backoffice switch)
  const masterAdsEnabled = !isVip && serverAdConfig?.enabled === true;
  const effectiveAdConfig: AdConfig = {
    enabled: masterAdsEnabled,
    maxAdsPerVideo: masterAdsEnabled ? serverAdConfig?.maxAdsPerVideo : 0,
    preRoll: {
      enabled: masterAdsEnabled && serverAdConfig?.preRoll?.enabled === true,
      title: serverAdConfig?.preRoll?.title || "Partenaire Officiel Koda",
      videoUrl: serverAdConfig?.preRoll?.videoUrl || "https://media.w3.org/2010/05/sintel/trailer.mp4",
      poster: serverAdConfig?.preRoll?.poster || "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1200&auto=format&fit=crop&q=80",
      targetUrl: serverAdConfig?.preRoll?.targetUrl || "https://moviebox01.com",
      skipDelaySeconds: serverAdConfig?.preRoll?.skipDelaySeconds ?? 5,
      durationSeconds: serverAdConfig?.preRoll?.durationSeconds ?? 15
    },
    midRoll: {
      enabled: masterAdsEnabled && serverAdConfig?.midRoll?.enabled === true,
      frequencyMinutes: serverAdConfig?.midRoll?.intervalMinutes ?? 12,
      skipDelaySeconds: serverAdConfig?.midRoll?.skipDelaySeconds ?? 5,
      cuePointsPercent: [0.2, 0.45, 0.7, 0.9]
    },
    pauseBanner: {
      enabled: masterAdsEnabled && serverAdConfig?.pauseBanner?.enabled === true,
      title: serverAdConfig?.pauseBanner?.title || "MovieBox VIP Pass",
      subtitle: serverAdConfig?.pauseBanner?.subtitle || "Regardez en 4K Ultra HD sans aucune publicité ni interruption",
      imageUrl: serverAdConfig?.pauseBanner?.imageUrl || "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80",
      targetUrl: serverAdConfig?.pauseBanner?.targetUrl || "https://moviebox01.com",
      ctaText: serverAdConfig?.pauseBanner?.ctaText || "Débloquer le VIP"
    },
    shortsAds: {
      enabled: masterAdsEnabled && serverAdConfig?.shortsAds?.enabled === true,
      maxAdsPerVideo: masterAdsEnabled ? serverAdConfig?.shortsAds?.maxAdsPerVideo : 0,
      interstitialFrequency: serverAdConfig?.shortsAds?.interstitialFrequency ?? 2,
      midRollSeconds: serverAdConfig?.shortsAds?.midRollSeconds ?? 25,
      skipDelaySeconds: serverAdConfig?.shortsAds?.skipDelaySeconds ?? 5,
      durationSeconds: serverAdConfig?.shortsAds?.durationSeconds ?? 15,
      title: serverAdConfig?.shortsAds?.title || "Pass VIP MovieBox - Zéro Publicité",
      subtitle: serverAdConfig?.shortsAds?.subtitle || "Marre des interruptions publicitaires ? Passez en mode VIP pour profiter de tous les Shorts en illimité et sans aucune pub !",
      videoUrl: serverAdConfig?.shortsAds?.videoUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      poster: serverAdConfig?.shortsAds?.poster || "https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=1200&auto=format&fit=crop&q=80",
      targetUrl: serverAdConfig?.shortsAds?.targetUrl || "https://moviebox01.com",
      vipCtaText: serverAdConfig?.shortsAds?.vipCtaText || "👑 Passer VIP (Supprimer toutes les pubs)",
      bannerAd: {
        enabled: masterAdsEnabled && serverAdConfig?.shortsAds?.enabled === true && serverAdConfig?.shortsAds?.bannerAd?.enabled === true,
        text: serverAdConfig?.shortsAds?.bannerAd?.text || "⚡ Passez VIP pour débloquer tous les épisodes en 4K sans pub",
        ctaText: serverAdConfig?.shortsAds?.bannerAd?.ctaText || "Devenir VIP"
      }
    }
  };

  // Next Episode helper
  const nextEpisode = (() => {
    if (!playingMedia) return undefined;
    const episodes = playingMedia.seasons?.[0]?.episodes || [];
    if (episodes.length === 0) return undefined;
    const currentIdx = playingEpisode
      ? episodes.findIndex((e) => e.id === playingEpisode.id)
      : -1;
    if (currentIdx >= 0 && currentIdx < episodes.length - 1) {
      return episodes[currentIdx + 1];
    }
    return undefined;
  })();

  const handlePlayNextEpisode = () => {
    if (nextEpisode) {
      setPlayingEpisode(nextEpisode);
      setShowEndOfPlay(false);
    }
  };

  // Route Screens
  const renderScreen = () => {
    // 1. Écran de détails spécifique aux Short Dramas (Screenshots 1 & 2 référence)
    if (selectedShortDetail) {
      return (
        <ShortDramaDetailScreen
          drama={selectedShortDetail}
          onBack={() => setSelectedShortDetail(null)}
          onPlayEpisode={(drama, epNum) => {
            setSelectedShortDetail(null);
            setSelectedShortDrama(drama);
            setSelectedShortEpisodeNum(epNum);
            setActiveTab('shorts');
          }}
          isFavorite={isFavorite(selectedShortDetail)}
          onToggleFavorite={handleToggleFavorite}
          onOpenSearch={() => {
            setSelectedShortDetail(null);
            setActiveTab('movies');
          }}
          onOpenAccount={() => setIsAccountDrawerOpen(true)}
          isVip={isVip}
        />
      );
    }

    // 2. Écran de détails classique pour Films et Séries
    if (selectedMediaDetail) {
      if (isDramaShort(selectedMediaDetail)) {
        return (
          <ShortDramaDetailScreen
            drama={selectedMediaDetail}
            onBack={() => setSelectedMediaDetail(null)}
            onPlayEpisode={(drama, epNum) => {
              setSelectedMediaDetail(null);
              setSelectedShortDrama(drama);
              setSelectedShortEpisodeNum(epNum);
              setActiveTab('shorts');
            }}
            isFavorite={isFavorite(selectedMediaDetail)}
            onToggleFavorite={handleToggleFavorite}
            onOpenSearch={() => {
              setSelectedMediaDetail(null);
              setActiveTab('movies');
            }}
            onOpenAccount={() => setIsAccountDrawerOpen(true)}
            isVip={isVip}
          />
        );
      }
      return (
        <MediaDetailScreen
          media={selectedMediaDetail}
          isFavorite={isFavorite(selectedMediaDetail)}
          onToggleFavorite={handleToggleFavorite}
          onPlay={handlePlayMedia}
          onBack={() => {
            setSelectedMediaDetail(null);
            setResumeAutoPlay(false);
          }}
          onSelectRelated={(item) => {
            if (isDramaShort(item)) {
              setSelectedShortDetail(item);
              setSelectedMediaDetail(null);
            } else {
              openMediaOverview(item);
            }
          }}
          catalog={catalog}
          relatedItems={catalog.filter((m) => m.id !== selectedMediaDetail.id)}
          isVip={isVip}
          onOpenVip={() => {
            setSelectedMediaDetail(null);
            setOverviewMedia(null);
            setPreviousTab(activeTab);
            setActiveTab('vip');
          }}
          onOpenDownloads={() => {
            setSelectedMediaDetail(null);
            setOverviewMedia(null);
            setActiveTab('downloads');
          }}
          adConfig={effectiveAdConfig}
          autoPlay={resumeAutoPlay}
          currentUsername={authUser?.username}
        />
      );
    }

    if (overviewMedia) {
      return (
        <MediaOverviewScreen
          media={overviewMedia}
          catalog={catalog}
          isFavorite={isFavorite(overviewMedia)}
          onToggleFavorite={handleToggleFavorite}
          onBack={() => setOverviewMedia(null)}
          onPlay={(enriched) => {
            setResumeAutoPlay(true);
            setSelectedMediaDetail(enriched);
          }}
          onSelectSimilar={(sim) => {
            if (isDramaShort(sim)) {
              setOverviewMedia(null);
              setSelectedShortDetail(sim);
            } else {
              setOverviewMedia(sim);
            }
          }}
          onOpenSearch={() => {
            setOverviewMedia(null);
            setActiveTab('movies');
          }}
        />
      );
    }

    if (selectedPlatformId) {
      return (
        <PlatformCatalogScreen
          platformId={selectedPlatformId}
          catalog={catalog}
          onBack={() => setSelectedPlatformId(null)}
          onSelectMedia={openMediaOverview}
        />
      );
    }

    switch (activeTab) {
      case 'home':
        return (
          <HomeScreen
            catalog={catalog}
            history={history}
            onSelectMedia={openMediaOverview}
            onPlayDirect={(item) => handlePlayMedia(item)}
            onOpenShorts={(item) => {
              setSelectedShortDetail(item);
            }}
            onOpenVip={() => setActiveTab('vip')}
            onSelectPlatform={(pid) => setSelectedPlatformId(pid)}
            onSeeAllCategory={(catName) => {
              setSelectedCategoryFilter(catName);
              setActiveTab('movies');
            }}
            onOpenSearch={() => {}}
            onOpenAccount={() => setIsSideMenuOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadNotificationsCount={unreadNotificationsCount}
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
            }}
            isVip={isVip}
          />
        );

      case 'shorts': {
        const dramaList = catalog.filter(isDramaShort);
        const finalDramas = dramaList;

        // Si un short drama est en cours de lecture plein écran 9:16
        if (selectedShortDrama) {
          return (
            <DramaShortsScreen
              dramas={finalDramas}
              initialDramaId={selectedShortDrama?.id}
              initialEpisodeNumber={selectedShortEpisodeNum}
              onBack={() => setSelectedShortDrama(null)}
              isVip={isVip}
              onOpenVip={() => setActiveTab('vip')}
              adConfig={effectiveAdConfig}
              currentUsername={authUser?.username}
            />
          );
        }

        // Sinon, afficher le portail d'accueil dédié aux shorts
        return (
          <ShortsHomeScreen
            catalog={catalog}
            onSelectDrama={(drama, epNum = 1, playImmediately = false) => {
              if (playImmediately) {
                setSelectedShortDrama(drama);
                setSelectedShortEpisodeNum(epNum);
              } else {
                setSelectedShortDetail(drama);
              }
            }}
            onOpenVip={() => setActiveTab('vip')}
            onOpenMenu={() => setIsSideMenuOpen(true)}
            isVip={isVip}
          />
        );
      }

      case 'movies':
        return (
          <ExploreScreen
            catalog={catalog.filter((m) => m.type === 'movie' && !isDramaShort(m))}
            onSelectMedia={openMediaOverview}
            onPlayDirect={(item) => setSelectedMediaDetail(item)}
            onOpenVip={() => {
              setPreviousTab(activeTab);
              setActiveTab('vip');
            }}
            onOpenSearch={() => setActiveTab('movies')}
            onOpenAccount={() => setIsSideMenuOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadNotificationsCount={unreadNotificationsCount}
            isVip={isVip}
            initialCategory={selectedCategoryFilter}
            defaultType="movie"
          />
        );

      case 'tv':
        return (
          <ExploreScreen
            catalog={catalog.filter((m) => m.type === 'series' && !isDramaShort(m))}
            onSelectMedia={openMediaOverview}
            onPlayDirect={(item) => setSelectedMediaDetail(item)}
            onOpenVip={() => {
              setPreviousTab(activeTab);
              setActiveTab('vip');
            }}
            onOpenSearch={() => setActiveTab('tv')}
            onOpenAccount={() => setIsSideMenuOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            unreadNotificationsCount={unreadNotificationsCount}
            isVip={isVip}
            defaultType="series"
          />
        );

      case 'tvshows':
        return (
          <TvShowsScreen
            catalog={catalog}
            onOpenMenu={() => setIsSideMenuOpen(true)}
            onSelectMedia={openMediaOverview}
          />
        );

      case 'adult':
        if (!isAdultUnlocked) return null;
        if (selectedAdultVideo) {
          return (
            <AdultVideoDetailScreen
              video={selectedAdultVideo}
              fallbackVideos={adultSimilarFallback}
              isVip={isVip}
              adConfig={effectiveAdConfig}
              adultProConfig={adultPinStatus}
              onBack={() => setSelectedAdultVideo(null)}
              onSelectVideo={(nextVid) => setSelectedAdultVideo(nextVid)}
              onOpenVip={() => {
                setPreviousTab('adult');
                setSelectedAdultVideo(null);
                setActiveTab('vip');
              }}
            />
          );
        }
        return (
          <AdultZoneScreen
            pinKey={adultPinKey}
            isVip={isVip}
            adultProConfig={adultPinStatus}
            onExit={() => {
              setSelectedAdultVideo(null);
              setActiveTab('home');
            }}
            onLockImmediately={() => {
              setSelectedAdultVideo(null);
              setIsAdultUnlocked(false);
              setActiveTab('home');
            }}
            onPlayVideo={(adultVideo, relatedVideos) => {
              setAdultSimilarFallback(relatedVideos || []);
              setSelectedAdultVideo(adultVideo);
            }}
            onOpenVip={() => {
              setPreviousTab('adult');
              setSelectedAdultVideo(null);
              setActiveTab('vip');
            }}
          />
        );

      case 'downloads':
        return (
          <DownloadsScreen
            isVip={isVip}
            catalog={catalog}
            onOpenVip={() => {
              setPreviousTab('downloads');
              setActiveTab('vip');
            }}
            onSelectMedia={(item) => setSelectedMediaDetail(item)}
            onBack={() => setActiveTab(previousTab === 'downloads' ? 'home' : previousTab)}
            showToast={(msg) => pushAppNotification({ id: `dl_toast_${Date.now()}`, title: 'Téléchargements', body: msg, type: 'info' })}
          />
        );

      case 'vip':
        return (
          <SubscriptionsScreen
            plans={vipPlans}
            isVip={isVip}
            onToggleVip={() => {
              const next = !isVip;
              toggleVip();
              if (authUser?.id) {
                const base = getBaseApiUrl();
                fetch(`${base}/api/auth/vip`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ userId: authUser.id, active: next }),
                })
                  .then((r) => r.json())
                  .then((d) => {
                    if (d?.success && d.user) {
                      setAuthUser(d.user);
                      try {
                        localStorage.setItem('koda_auth_user', JSON.stringify(d.user));
                      } catch {}
                      pushAppNotification({
                        id: `vip_toggle_${Date.now()}`,
                        title: next ? 'Mode VIP activé' : 'Retour au mode Gratuit',
                        body: next
                          ? 'Votre mode VIP est activé (4K Ultra HD & Zéro pub).'
                          : 'Vous êtes revenu en mode Gratuit (720p & Publicités actives).',
                        type: 'vip',
                      });
                    }
                  })
                  .catch(() => {});
              }
            }}
            onBack={() => setActiveTab(previousTab === 'vip' ? 'home' : previousTab)}
          />
        );

      case 'mylist':
        return (
          <MyListScreen
            favorites={favorites}
            history={history}
            onSelectMedia={openMediaOverview}
            onRemoveFavorite={(id) => handleToggleFavorite({ id } as any)}
            onClearHistory={() => {
              setHistory([]);
              localStorage.removeItem('swimbox_history');
            }}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full bg-black flex items-center justify-center p-0 overflow-hidden">
      {/* PHONE SIMULATOR: TRUE DEEP BLACK #000000, NO BORDER */}
      <div className="w-full max-w-[430px] h-full sm:h-[900px] relative bg-black overflow-hidden flex flex-col sm:shadow-2xl">
        {/* Top Header for non-home screens (Home, Shorts, Movies, Series, TVShows, Adult & Downloads embed their own header) */}
        {activeTab !== 'home' && !selectedPlatformId && !overviewMedia && activeTab !== 'shorts' && activeTab !== 'movies' && activeTab !== 'tv' && activeTab !== 'tvshows' && activeTab !== 'adult' && activeTab !== 'downloads' && !selectedMediaDetail && (
          <Header
            showSearch={false}
            onOpenSearch={() => {}}
            onOpenVip={() => setActiveTab('vip')}
            onOpenAccount={() => setIsSideMenuOpen(true)}
            searchQuery={searchQuery}
            onSearchChange={(q) => setSearchQuery(q)}
            isVip={isVip}
          />
        )}

        {/* Main Scrollable View */}
        <main ref={mainRef} className="w-full flex-1 overflow-y-auto overflow-x-hidden no-scrollbar bg-black pb-20">
          <Suspense fallback={<LazyRouteFallback />}>
            {renderScreen()}
          </Suspense>
        </main>

        {/* Bottom Nav Bar (Cachée pendant lecture plein écran, Shorts plein écran et AdultZone) */}
        {!playingMedia && !(activeTab === 'shorts' && selectedShortDrama) && activeTab !== 'adult' && (
          <BottomNavBar
            activeTab={activeTab}
            onTabChange={(tab) => {
              setSelectedMediaDetail(null);
              setSelectedAdultVideo(null);
              setOverviewMedia(null);
              setSelectedPlatformId(null);
              if ((tab === 'vip' || tab === 'downloads') && activeTab !== tab) {
                setPreviousTab(activeTab);
              }
              if (tab === 'shorts') {
                setSelectedShortDrama(null);
              }
              setActiveTab(tab);
            }}
            favoritesCount={favorites.length}
            isVip={isVip}
            activeDownloadsCount={activeDownloadsCount}
            downloadsCount={completedDownloadsCount}
          />
        )}

        {/* 🎬 NATIVE ANTI-AD PLAYER */}
        {playingMedia && (
          <Suspense fallback={<LazyRouteFallback />}>
            <NativeMovieBoxPlayer
              media={playingMedia}
              episode={playingEpisode}
              adConfig={effectiveAdConfig}
              similarItems={playingRelatedItems}
              onSwitchMedia={(nextItem) => {
                setPlayingEpisode(undefined);
                setPlayingRelatedItems((prev) =>
                  [playingMedia, ...prev.filter((x) => x.id !== nextItem.id)].slice(0, 18)
                );
                setPlayingMedia(nextItem);
              }}
              onBack={() => {
                setPlayingMedia(null);
                setPlayingRelatedItems([]);
              }}
              onEnded={() => setShowEndOfPlay(true)}
              onNextEpisode={nextEpisode ? handlePlayNextEpisode : undefined}
            />
          </Suspense>
        )}

        {/* 🏆 END OF PLAY MODAL */}
        {showEndOfPlay && playingMedia && (
          <EndOfPlayModal
            media={playingMedia}
            currentEpisode={playingEpisode}
            nextEpisode={nextEpisode}
            relatedItems={catalog.filter((m) => m.id !== playingMedia.id).slice(0, 4)}
            onReplay={() => setShowEndOfPlay(false)}
            onPlayNext={handlePlayNextEpisode}
            onSelectMedia={(item) => {
              setShowEndOfPlay(false);
              handlePlayMedia(item);
            }}
            onClose={() => {
              setShowEndOfPlay(false);
              setPlayingMedia(null);
            }}
          />
        )}

        {/* 📋 MENU LATÉRAL TRANSLUCIDE GAUCHE (Films, TV Shows, Séries, Animés, Drama, Adult Zone, Profil) */}
        <SideNavigationDrawer
          isOpen={isSideMenuOpen}
          onClose={() => setIsSideMenuOpen(false)}
          isVip={isVip}
          authUser={authUser}
          downloadsCount={completedDownloadsCount}
          favoritesCount={favorites.length}
          unreadNotificationsCount={unreadNotificationsCount}
          adultZoneEnabled={adultPinStatus.adultZoneEnabled}
          onNavigateTab={(tab) => {
            setSelectedMediaDetail(null);
            setOverviewMedia(null);
            setSelectedPlatformId(null);
            if (tab === 'shorts') setSelectedShortDrama(null);
            if (tab === 'movies') setSelectedCategoryFilter('all');
            setActiveTab(tab);
          }}
          onOpenAnimes={() => {
            setSelectedMediaDetail(null);
            setOverviewMedia(null);
            setSelectedPlatformId(null);
            setSelectedCategoryFilter('animation');
            setActiveTab('movies');
          }}
          onOpenAdultZone={openAdultZoneFlow}
          onOpenProfile={() => setIsAccountDrawerOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
        />

        {/* 🔐 PORTAIL SÉCURITÉ ADULT ZONE (PIN 4+ CHIFFRES & CONFIRMATION 18+) */}
        <AdultZoneGateModal
          isOpen={Boolean(adultGateStep)}
          step={adultGateStep || 'pin'}
          hasPin={adultPinStatus.hasPin}
          pinKey={adultPinKey}
          onCancel={() => setAdultGateStep(null)}
          onPinSuccess={(createdPin) => {
            if (createdPin) {
              setAdultPinStatus((prev) => ({ ...prev, hasPin: true }));
            }
            setAdultGateStep('age');
          }}
          onAgeConfirm={() => {
            setAdultGateStep(null);
            setIsAdultUnlocked(true);
            setActiveTab('adult');
          }}
        />

        {/* 👤 COMPTE UTILISATEUR & PARAMÈTRES (DRAWER LATÉRAL) */}
        <AccountDrawer
          isOpen={isAccountDrawerOpen}
          onClose={() => setIsAccountDrawerOpen(false)}
          isVip={isVip}
          authUser={authUser}
          onAuthSuccess={(user) => {
            setAuthUser(user);
            try {
              localStorage.setItem('koda_auth_user', JSON.stringify(user));
            } catch {}
            if (user.vipActive) {
              pushAppNotification({
                id: `vip48_${user.id}`,
                title: 'Mode VIP activé pendant 48h',
                body: `Bienvenue ${user.username} ! Votre mode VIP est activé pendant 48h dans votre application Koda (4K & Zéro pub).`,
                type: 'vip',
              });
            }
          }}
          onLogout={() => {
            setAuthUser(null);
            setIsVipManual(false);
            try {
              localStorage.removeItem('koda_auth_user');
              localStorage.removeItem('swimbox_is_vip');
            } catch {}
          }}
          onOpenSubscriptions={() => {
            setPreviousTab(activeTab);
            setActiveTab('vip');
          }}
          onOpenDownloads={() => {
            setPreviousTab(activeTab);
            setActiveTab('downloads');
          }}
          downloadsCount={completedDownloadsCount}
          onClearHistory={() => {
            setHistory([]);
            localStorage.removeItem('swimbox_history');
          }}
          historyCount={history.length}
          favoritesCount={favorites.length}
        />

        {/* 🔔 CENTRE DE NOTIFICATIONS */}
        <NotificationsDrawer
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
          notifications={notifications}
          onSelectNotification={(n) => {
            setNotifications((prev) => {
              const next = prev.map((x) => (x.id === n.id ? { ...x, read: true } : x));
              try {
                localStorage.setItem('koda_notifications', JSON.stringify(next));
              } catch {}
              return next;
            });
            setIsNotificationsOpen(false);
            if (n.targetMediaId || n.targetUrl || n.targetTab) {
              handleAnnouncementAction({
                id: n.id,
                title: n.title,
                body: n.body,
                imageUrl: n.imageUrl,
                actionType: n.actionType || (n.targetMediaId ? 'media' : n.targetUrl ? 'url' : n.targetTab ? 'tab' : 'none'),
                targetMediaId: n.targetMediaId,
                targetUrl: n.targetUrl,
                targetTab: n.targetTab,
              });
            }
          }}
          onMarkAllRead={() => {
            setNotifications((prev) => {
              const next = prev.map((n) => ({ ...n, read: true }));
              try {
                localStorage.setItem('koda_notifications', JSON.stringify(next));
              } catch {}
              return next;
            });
          }}
          onClearAll={() => {
            setNotifications([]);
            try {
              localStorage.removeItem('koda_notifications');
            } catch {}
          }}
        />

        {/* 🎁 RAPPEL PÉRIODIQUE : CRÉER UN COMPTE = 48H VIP OFFERT */}
        {showAuthReminder && !authUser && (
          <div className="fixed bottom-20 left-3 right-3 z-[80] max-w-md mx-auto p-3.5 rounded-2xl bg-[#111827]/95 backdrop-blur-xl border border-amber-400/40 shadow-2xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-300 truncate">
                🎁 48h VIP OFFERT (0 pub + 4K)
              </p>
              <p className="text-[10px] text-slate-300 truncate">
                Créez un compte gratuit pour profiter de 2 jours sans pub !
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowAuthReminder(false)}
                className="px-2 py-1.5 rounded-xl bg-white/10 text-[10px] font-bold text-slate-300"
              >
                Fermer
              </button>
              <button
                onClick={() => {
                  setShowAuthReminder(false);
                  setIsAccountDrawerOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-black font-black text-[10px]"
              >
                Activer
              </button>
            </div>
          </div>
        )}

        {/* 🔔 PUSH NOTIFICATION BANNER (INSTANT BACK-OFFICE SYNCHRONIZATION) */}
        <PushNotificationBanner
          notification={activePushNotification}
          onDismiss={() => setActivePushNotification(null)}
          onAction={handleAnnouncementAction}
          catalog={catalog}
        />

        {/* 📢 IN-APP ANNOUNCEMENT MODAL */}
        <InAppAnnouncementModal
          announcement={activeInAppAnnouncement}
          onDismiss={() => {
            if (activeInAppAnnouncement?.id) {
              try {
                sessionStorage.setItem('swimbox_dismissed_inapp', activeInAppAnnouncement.id);
              } catch {}
            }
            setActiveInAppAnnouncement(null);
          }}
          onAction={handleAnnouncementAction}
          catalog={catalog}
        />

        {/* 🚫 BLOCKED / BANNED / SUSPENDED / MAINTENANCE OVERLAY */}
        {(isDeviceBlocked || bannedInfo || maintenanceInfo?.active) && (
          <div className="fixed inset-0 z-[9998] bg-[#0B0D12] flex flex-col items-center justify-center p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 text-2xl font-black">
              !
            </div>
            <h2 className="text-xl font-black text-white">
              {bannedInfo
                ? bannedInfo.status === 'banned'
                  ? 'Compte banni'
                  : 'Compte suspendu'
                : isDeviceBlocked
                  ? 'Accès suspendu'
                  : 'Maintenance en cours'}
            </h2>
            <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
              {bannedInfo
                ? bannedInfo.reason
                : isDeviceBlocked
                  ? 'Votre appareil a été temporairement bloqué par l\'administrateur Koda.'
                  : maintenanceInfo?.message}
            </p>
          </div>
        )}

        {/* 📦 APK NATIVE UPDATE MODAL (OPTIONNELLE OU BLOQUANTE) */}
        {apkUpdate && (
          <div className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-5">
            <div className="w-full max-w-sm rounded-3xl bg-[#111827] border border-sky-500/40 p-6 shadow-2xl space-y-4">
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-400 text-[10px] font-black uppercase tracking-wider">
                  {apkUpdate.forceUpdate ? 'Mise à jour obligatoire' : 'Nouvelle version disponible'}
                </span>
                <h3 className="text-lg font-black text-white">
                  Koda v{apkUpdate.latestVersion} est disponible
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {apkUpdate.changelog}
                </p>
              </div>

              {isDownloadingApk && (
                <div className="space-y-1.5">
                  <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200"
                      style={{ width: `${apkDownloadProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-bold text-sky-300 text-center">
                    Téléchargement en cours... {apkDownloadProgress}%
                  </p>
                </div>
              )}

              {apkDownloadError && (
                <p className="text-[11px] font-bold text-rose-400 text-center">
                  {apkDownloadError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                {!apkUpdate.forceUpdate && !isDownloadingApk && (
                  <button
                    onClick={() => setApkUpdate(null)}
                    className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold text-slate-300 cursor-pointer"
                  >
                    Plus tard
                  </button>
                )}
                <button
                  disabled={isDownloadingApk}
                  onClick={async () => {
                    setApkDownloadError(null);
                    setIsDownloadingApk(true);
                    setApkDownloadProgress(0);
                    try {
                      await installApkUpdate(apkUpdate.apkUrl, (pct) => setApkDownloadProgress(pct), {
                        releaseId: apkUpdate.releaseId,
                        version: apkUpdate.latestVersion,
                      });
                    } catch (err: any) {
                      setApkDownloadError(err?.message || 'Erreur lors du téléchargement.');
                    } finally {
                      setIsDownloadingApk(false);
                    }
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 text-black font-black text-xs cursor-pointer disabled:opacity-60"
                >
                  {isDownloadingApk ? 'Téléchargement...' : 'Télécharger et Installer'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 🔄 OTA BACKGROUND UPDATE PROMPT */}
        {otaUpdate && (
          <div className="fixed bottom-20 left-3 right-3 z-[85] max-w-md mx-auto p-3.5 rounded-2xl bg-[#111827]/95 backdrop-blur-xl border border-emerald-400/40 shadow-2xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-black text-white truncate">
                Mise à jour Koda v{otaUpdate.latestVersion} disponible
              </p>
              <p className={`text-[10px] truncate ${otaError ? 'text-rose-400 font-bold' : 'text-slate-300'}`}>
                {otaError
                  ? otaError
                  : isApplyingOta
                    ? 'Mise à jour en arrière-plan...'
                    : otaUpdate.notes || 'Nouvelles fonctionnalités prêtes.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!isApplyingOta && (
                <button
                  onClick={() => {
                    setOtaError(null);
                    setOtaUpdate(null);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
                >
                  Plus tard
                </button>
              )}
              <button
                disabled={isApplyingOta}
                onClick={async () => {
                  setOtaError(null);
                  setIsApplyingOta(true);
                  try {
                    await applyOtaUpdate(otaUpdate);
                    setOtaUpdate(null);
                  } catch (err: any) {
                    setOtaError(err?.message || 'Erreur lors de la mise à jour OTA.');
                    setIsApplyingOta(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-black font-black text-[11px] cursor-pointer disabled:opacity-60"
              >
                {isApplyingOta ? 'Mise à jour...' : otaError ? 'Réessayer' : 'Mettre à jour'}
              </button>
            </div>
          </div>
        )}

        {/* ✨ ONBOARDING PREMIER LANCEMENT */}
        {showOnboarding && (
          <OnboardingScreen
            onFinish={() => {
              try {
                localStorage.setItem('koda_onboarding_done', '1');
              } catch {}
              setShowOnboarding(false);
            }}
          />
        )}
      </div>
    </div>
  );
};
