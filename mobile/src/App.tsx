import React, { useState, useEffect, useCallback } from 'react';
import { MediaItem, Episode, AdConfig, SubscriptionPlan } from './types';
import {
  fetchAllCatalog,
  subscribeToLiveCatalog,
  fetchSubscriptionPlans,
  pingBackOffice,
  fetchLiveAdConfig,
  subscribeToLiveAnnouncements,
  fetchActiveInAppAnnouncements,
  DEFAULT_VIP_PLANS
} from './services/api';
import { initNativePushNotifications } from './services/pushNotifications';
import { checkOtaUpdate, applyOtaUpdate, OtaUpdateInfo } from './services/otaUpdate';
import { OnboardingScreen } from './components/OnboardingScreen';

// Screens & Components
import { Header } from './components/Header';
import { BottomNavBar, TabType } from './components/BottomNavBar';
import { HomeScreen } from './screens/HomeScreen';
import { ExploreScreen } from './screens/ExploreScreen';
import { SubscriptionsScreen } from './screens/SubscriptionsScreen';
import { MyListScreen } from './screens/MyListScreen';
import { MediaDetailScreen } from './screens/MediaDetailScreen';
import { ShortDramaDetailScreen } from './screens/ShortDramaDetailScreen';
import { DramaShortsScreen } from './screens/DramaShortsScreen';
import { ShortsHomeScreen } from './screens/ShortsHomeScreen';
import { NativeMovieBoxPlayer } from './components/NativeMovieBoxPlayer';
import { EndOfPlayModal } from './components/EndOfPlayModal';
import { AccountDrawer } from './components/AccountDrawer';
import {
  PushNotificationBanner,
  InAppAnnouncementModal,
  PushNotificationPayload,
  InAppAnnouncementPayload
} from './components/MobileAnnouncements';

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
  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [isAccountDrawerOpen, setIsAccountDrawerOpen] = useState<boolean>(false);
  const [selectedMediaDetail, setSelectedMediaDetail] = useState<MediaItem | null>(null);
  const [selectedShortDetail, setSelectedShortDetail] = useState<MediaItem | null>(null);
  const [selectedShortDrama, setSelectedShortDrama] = useState<MediaItem | null>(null);
  const [selectedShortEpisodeNum, setSelectedShortEpisodeNum] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  const isDramaShort = (m: MediaItem) => {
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
  };

  // Player State
  const [playingMedia, setPlayingMedia] = useState<MediaItem | null>(null);
  const [playingEpisode, setPlayingEpisode] = useState<Episode | undefined>(undefined);
  const [showEndOfPlay, setShowEndOfPlay] = useState<boolean>(false);

  // Data State
  const [catalog, setCatalog] = useState<MediaItem[]>([]);
  const [vipPlans, setVipPlans] = useState<SubscriptionPlan[]>(DEFAULT_VIP_PLANS);
  const [serverStatus, setServerStatus] = useState<{ ok: boolean; message: string; latencyMs: number }>({
    ok: false,
    message: 'Connecting...',
    latencyMs: 0,
  });

  // VIP State (Zero Ads, 4K unlocked)
  const [isVip, setIsVip] = useState<boolean>(() => {
    try {
      return localStorage.getItem('swimbox_is_vip') === 'true';
    } catch {
      return false;
    }
  });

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

  const [serverAdConfig, setServerAdConfig] = useState<any>(null);

  // Live Push & In-App Announcements State
  const [activePushNotification, setActivePushNotification] = useState<PushNotificationPayload | null>(null);
  const [activeInAppAnnouncement, setActiveInAppAnnouncement] = useState<InAppAnnouncementPayload | null>(null);

  // Handler: When user clicks on a Push Notification banner or In-App modal
  const handleAnnouncementAction = useCallback((announcement: PushNotificationPayload | InAppAnnouncementPayload) => {
    // 1. Direct Media Redirect (Film, Série ou Short Drama)
    if (announcement.actionType === 'media' && announcement.targetMediaId) {
      const targetId = announcement.targetMediaId;
      const found = catalog.find(
        (m) =>
          m.id === targetId ||
          m.id === `fs-${targetId}` ||
          m.id === targetId.replace(/^fs-/, '') ||
          m.title.toLowerCase().includes(targetId.toLowerCase())
      );

      if (found) {
        if (isDramaShort(found)) {
          // It's a Short Drama -> Open Short Detail or launch directly
          setSelectedShortDetail(found);
          setSelectedShortDrama(null);
          setSelectedMediaDetail(null);
          setPlayingMedia(null);
          setActiveTab('shorts');
        } else {
          // It's a Movie or Series -> Open Media Detail & Player
          setSelectedMediaDetail(found);
          setSelectedShortDetail(null);
          setSelectedShortDrama(null);
          setPlayingMedia(null);
        }
        setActivePushNotification(null);
        setActiveInAppAnnouncement(null);
        return;
      }
    }

    // 2. Tab Navigation Redirect (ex: 'home', 'shorts', 'vip', 'explore')
    if (announcement.actionType === 'tab' && announcement.targetTab) {
      const tab = announcement.targetTab.toLowerCase() as TabType;
      if (['home', 'shorts', 'explore', 'vip', 'mylist'].includes(tab)) {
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
  }, [catalog]);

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
    const unsubscribeAnnouncements = subscribeToLiveAnnouncements(
      (push) => {
        // Instant visual notification when Back-Office pushes
        setActivePushNotification(push);
      },
      (inApp) => {
        setActiveInAppAnnouncement(inApp);
      }
    );

    // 2b. Register native Android/iOS FCM push notifications (when running in Capacitor)
    let cleanupNativePush: (() => void) | undefined;
    initNativePushNotifications(
      (push) => setActivePushNotification({
        id: push.id || `push-${Date.now()}`,
        title: push.title || 'Koda',
        body: push.body || '',
        imageUrl: push.imageUrl,
        actionType: (push.actionType as any) || 'none',
        targetMediaId: push.targetMediaId,
        targetUrl: push.targetUrl,
        targetTab: push.targetTab,
      }),
      (tapPush) => handleAnnouncementAction({
        id: tapPush.id || `push-${Date.now()}`,
        title: tapPush.title || 'Koda',
        body: tapPush.body || '',
        imageUrl: tapPush.imageUrl,
        actionType: (tapPush.actionType as any) || 'none',
        targetMediaId: tapPush.targetMediaId,
        targetUrl: tapPush.targetUrl,
        targetTab: tapPush.targetTab,
      })
    ).then((cleanup) => {
      cleanupNativePush = cleanup;
    });

    // Initial check for any active in-app announcements (only if user hasn't seen it this session)
    try {
      const dismissed = sessionStorage.getItem('swimbox_dismissed_inapp');
      if (!dismissed) {
        fetchActiveInAppAnnouncements().then((list) => {
          if (list && list.length > 0) {
            setActiveInAppAnnouncement(list[0]);
          }
        });
      }
    } catch {}

    // 3. Fetch VIP plans and live ad configuration from back-office
    fetchSubscriptionPlans().then((plans) => setVipPlans(plans));
    fetchLiveAdConfig().then((cfg) => {
      if (cfg) setServerAdConfig(cfg);
    });
    checkOtaUpdate().then((info) => {
      if (info) setOtaUpdate(info);
    });
    pingBackOffice().then((status) => setServerStatus((prev) => (prev.ok ? prev : status)));

    const interval = setInterval(async () => {
      const status = await pingBackOffice();
      setServerStatus((prev) => (prev.ok ? { ...status, message: prev.message } : status));
    }, 20000);
    const otaInterval = setInterval(() => {
      checkOtaUpdate().then((info) => {
        if (info) setOtaUpdate(info);
      });
    }, 60000);

    return () => {
      unsubscribe();
      unsubscribeAnnouncements();
      if (cleanupNativePush) cleanupNativePush();
      clearInterval(interval);
      clearInterval(otaInterval);
    };
  }, []); // Run ONCE on mount — do not put dynamic handlers in dependency array!

  // Favorite toggle
  const isFavorite = (item: MediaItem) => favorites.some((f) => f.id === item.id);
  const handleToggleFavorite = (item: MediaItem) => {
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
  };

  // Launch Player
  const handlePlayMedia = (media: MediaItem, episode?: Episode) => {
    if (isDramaShort(media)) {
      setSelectedShortDetail(null);
      setSelectedShortDrama(media);
      setSelectedShortEpisodeNum(episode?.episodeNumber || 1);
      setActiveTab('shorts');
      return;
    }

    setPlayingMedia(media);
    setPlayingEpisode(episode);
    setShowEndOfPlay(false);

    // Record in history
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.item.id !== media.id);
      const updated = [
        { item: media, progressPercent: 15, timestamp: Date.now() },
        ...filtered,
      ].slice(0, 20);
      localStorage.setItem('swimbox_history', JSON.stringify(updated));
      return updated;
    });
  };

  // Ad Config (Disabled if VIP, 100% Backoffice Controlled)
  const effectiveAdConfig: AdConfig = {
    enabled: !isVip && (serverAdConfig?.enabled ?? true),
    preRoll: {
      enabled: !isVip && (serverAdConfig?.preRoll?.enabled ?? true),
      title: serverAdConfig?.preRoll?.title || "MovieBox Partner Sponsor",
      videoUrl: serverAdConfig?.preRoll?.videoUrl || "https://media.w3.org/2010/05/sintel/trailer.mp4",
      poster: serverAdConfig?.preRoll?.poster || "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1200&auto=format&fit=crop&q=80",
      targetUrl: serverAdConfig?.preRoll?.targetUrl || "https://moviebox01.com",
      skipDelaySeconds: serverAdConfig?.preRoll?.skipDelaySeconds ?? 5,
      durationSeconds: serverAdConfig?.preRoll?.durationSeconds ?? 15
    },
    midRoll: {
      enabled: !isVip && (serverAdConfig?.midRoll?.enabled ?? false),
      frequencyMinutes: serverAdConfig?.midRoll?.intervalMinutes ?? 12,
      skipDelaySeconds: serverAdConfig?.midRoll?.skipDelaySeconds ?? 5,
      cuePointsPercent: [0.2, 0.45, 0.7, 0.9]
    },
    pauseBanner: {
      enabled: !isVip && (serverAdConfig?.pauseBanner?.enabled ?? true),
      title: serverAdConfig?.pauseBanner?.title || "MovieBox VIP Pass",
      subtitle: serverAdConfig?.pauseBanner?.subtitle || "Regardez en 4K Ultra HD sans aucune publicité ni interruption",
      imageUrl: serverAdConfig?.pauseBanner?.imageUrl || "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80",
      targetUrl: serverAdConfig?.pauseBanner?.targetUrl || "https://moviebox01.com",
      ctaText: serverAdConfig?.pauseBanner?.ctaText || "Débloquer le VIP"
    },
    shortsAds: {
      enabled: !isVip && (serverAdConfig?.shortsAds?.enabled ?? true),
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
        enabled: !isVip && (serverAdConfig?.shortsAds?.bannerAd?.enabled ?? true),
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
          onBack={() => setSelectedMediaDetail(null)}
          onSelectRelated={(item) => {
            if (isDramaShort(item)) {
              setSelectedShortDetail(item);
              setSelectedMediaDetail(null);
            } else {
              setSelectedMediaDetail(item);
            }
          }}
          catalog={catalog}
          relatedItems={catalog.filter((m) => m.id !== selectedMediaDetail.id)}
          isVip={isVip}
          adConfig={effectiveAdConfig}
        />
      );
    }

    switch (activeTab) {
      case 'home':
        return (
          <HomeScreen
            catalog={catalog}
            history={history}
            onSelectMedia={(item) => {
              if (isDramaShort(item)) {
                setSelectedShortDetail(item);
              } else {
                setSelectedMediaDetail(item);
              }
            }}
            onPlayDirect={(item) => handlePlayMedia(item)}
            onOpenShorts={(item) => {
              setSelectedShortDetail(item);
            }}
            onOpenVip={() => setActiveTab('vip')}
            onSeeAllCategory={(catName) => {
              setSelectedCategoryFilter(catName);
              setActiveTab('movies');
            }}
            onOpenSearch={() => setActiveTab('movies')}
            onOpenAccount={() => setIsAccountDrawerOpen(true)}
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
              setActiveTab('movies');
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
            isVip={isVip}
          />
        );
      }

      case 'movies':
        return (
          <ExploreScreen
            catalog={catalog.filter((m) => m.type === 'movie')}
            onSelectMedia={(item) => setSelectedMediaDetail(item)}
            initialCategory={selectedCategoryFilter}
            defaultType="movie"
          />
        );

      case 'tv':
        return (
          <ExploreScreen
            catalog={catalog.filter((m) => m.type === 'series')}
            onSelectMedia={(item) => setSelectedMediaDetail(item)}
            defaultType="series"
          />
        );

      case 'vip':
        return (
          <SubscriptionsScreen
            plans={vipPlans}
            isVip={isVip}
            onToggleVip={toggleVip}
          />
        );

      case 'mylist':
        return (
          <MyListScreen
            favorites={favorites}
            history={history}
            onSelectMedia={(item) => setSelectedMediaDetail(item)}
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
    <div className="min-h-screen bg-black flex items-center justify-center p-0">
      {/* PHONE SIMULATOR: TRUE DEEP BLACK #000000, NO BORDER */}
      <div className="w-full max-w-[430px] h-[100dvh] sm:h-[900px] relative bg-black overflow-x-hidden flex flex-col sm:shadow-2xl">
        {/* Top Header for non-home screens (Home & Shorts embed their own header) */}
        {activeTab !== 'home' && activeTab !== 'shorts' && !selectedMediaDetail && (
          <Header
            showSearch={false}
            onOpenSearch={() => {}}
            onOpenVip={() => setActiveTab('vip')}
            onOpenAccount={() => setIsAccountDrawerOpen(true)}
            searchQuery={searchQuery}
            onSearchChange={(q) => setSearchQuery(q)}
            isVip={isVip}
          />
        )}

        {/* Main Scrollable View */}
        <main className="w-full flex-1 overflow-y-auto no-scrollbar bg-black">
          {renderScreen()}
        </main>

        {/* Bottom Nav Bar (Affiché sur ShortsHomeScreen, caché uniquement pendant la lecture vidéo verticale plein écran) */}
        {!playingMedia && !(activeTab === 'shorts' && selectedShortDrama) && (
          <BottomNavBar
            activeTab={activeTab}
            onTabChange={(tab) => {
              setSelectedMediaDetail(null);
              if (tab === 'shorts') {
                setSelectedShortDrama(null);
              }
              setActiveTab(tab);
            }}
            favoritesCount={favorites.length}
            isVip={isVip}
          />
        )}

        {/* 🎬 NATIVE ANTI-AD PLAYER */}
        {playingMedia && (
          <NativeMovieBoxPlayer
            media={playingMedia}
            episode={playingEpisode}
            adConfig={effectiveAdConfig}
            onBack={() => setPlayingMedia(null)}
            onEnded={() => setShowEndOfPlay(true)}
            onNextEpisode={nextEpisode ? handlePlayNextEpisode : undefined}
          />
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

        {/* 👤 COMPTE UTILISATEUR & PARAMÈTRES (DRAWER LATÉRAL) */}
        <AccountDrawer
          isOpen={isAccountDrawerOpen}
          onClose={() => setIsAccountDrawerOpen(false)}
          isVip={isVip}
          onToggleVip={toggleVip}
          onOpenSubscriptions={() => setActiveTab('vip')}
          onClearHistory={() => {
            setHistory([]);
            localStorage.removeItem('swimbox_history');
          }}
          historyCount={history.length}
          favoritesCount={favorites.length}
        />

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

        {/* 🔄 OTA BACKGROUND UPDATE PROMPT */}
        {otaUpdate && (
          <div className="fixed bottom-20 left-3 right-3 z-[85] max-w-md mx-auto p-3.5 rounded-2xl bg-[#111827]/95 backdrop-blur-xl border border-emerald-400/40 shadow-2xl flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-black text-white truncate">
                Mise à jour Koda v{otaUpdate.latestVersion} disponible
              </p>
              <p className="text-[10px] text-slate-300 truncate">
                {isApplyingOta
                  ? 'Mise à jour en arrière-plan...'
                  : otaUpdate.notes || 'Nouvelles fonctionnalités prêtes.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {!isApplyingOta && (
                <button
                  onClick={() => setOtaUpdate(null)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
                >
                  Plus tard
                </button>
              )}
              <button
                disabled={isApplyingOta}
                onClick={async () => {
                  setIsApplyingOta(true);
                  try {
                    await applyOtaUpdate(otaUpdate);
                    setOtaUpdate(null);
                  } catch {
                    setIsApplyingOta(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-black font-black text-[11px] cursor-pointer disabled:opacity-60"
              >
                {isApplyingOta ? 'Mise à jour...' : 'Mettre à jour'}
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
