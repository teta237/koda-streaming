export type MediaType = 'movie' | 'series';
export type VideoQuality = '4K ULTRA HD' | '1080p FHD' | '720p HD';
export type AudioLanguage = 'VF' | 'VOSTFR' | 'MULTI';

export interface ServerSource {
  id: string;
  name: string;
  host: 'vidzy' | 'fsvid' | 'voe' | 'uqload' | 'filmoon' | 'vidoza' | 'upstream' | 'doodstream' | 'streamtape' | 'supervideo' | 'direct' | 'custom' | string;
  quality: '1080p' | '720p' | '4K' | '1080p FHD' | string;
  language: 'VF' | 'VOSTFR' | 'MULTI' | string;
  embedUrl: string;
  directUrl?: string;
  pingMs: number;
  status: 'online' | 'slow' | 'offline';
}

export interface Episode {
  id: string;
  seasonNumber?: number;
  episodeNumber: number;
  title: string;
  duration: string;
  thumbnail: string;
  synopsis: string;
  servers: ServerSource[];
  directVideoUrl?: string;
  selected?: boolean;
  [key: string]: any;
}

export interface Season {
  seasonNumber: number;
  title: string;
  episodesCount: number;
  episodes: Episode[];
}

export interface MediaItem {
  id: string;
  title: string;
  originalTitle: string;
  type: MediaType;
  year: number;
  quality: VideoQuality;
  rating: number; // e.g. 8.8
  matchRate: number; // e.g. 97%
  duration: string; // e.g. "2h 46min" or "2 Saisons"
  ageLimit: string; // e.g. "12+", "16+", "Tous publics"
  synopsis: string;
  genres: string[];
  languages: AudioLanguage[];
  poster: string;
  backdrop: string;
  trailerUrl?: string;
  trailerYoutubeKey?: string;
  directVideoUrl?: string; // Playable HTML5/HLS stream for custom player
  servers: ServerSource[];
  seasons?: Season[];
  cast: string[];
  director: string;
  sourceSite: 'french-stream.net' | 'amazon_prime' | 'netflix' | 'mass_grabbed' | 'w16.french-manga.net' | 'french-manga' | 'manual_admin' | string;
  category?: 'movie' | 'series' | 'anime' | string;
  grabbedAt?: string;
  featured?: boolean;
  top10Rank?: number; // 1 to 10
  isPublished?: boolean; // Controls whether media is visible on Front Office (true = published, false = draft)
  publishedAt?: string;
  updatedAt?: string;
  name?: string;
  overview?: string;
  description?: string;
  [key: string]: any;
}

export interface GrabberJob {
  id: string;
  targetUrl: string;
  site: string;
  status: 'idle' | 'parsing_dom' | 'extracting_metadata' | 'extracting_embeds' | 'testing_servers' | 'completed' | 'failed';
  progress: number;
  result?: MediaItem;
  logs: string[];
  timestamp: string;
}

export interface EmbedAnalysisResult {
  rawUrl: string;
  detectedHost: string;
  sanitizedEmbedUrl: string;
  isDirectPlayable: boolean;
  estimatedQuality: string;
  latencyMs: number;
  status: 'active' | 'warning' | 'dead';
  sandboxFlags: string[];
}

export interface AdCampaign {
  id: string;
  name: string;
  advertiser: string;
  format: 'pre-roll' | 'mid-roll' | 'pause-ad' | 'ticker' | 'pop-under' | 'banner';
  status: 'active' | 'paused' | 'completed';
  cpm: number; // Cost per 1000 views in EUR
  cpc: number; // Cost per click in EUR
  impressions: number;
  clicks: number;
  spent: number;
  startDate: string;
  endDate?: string;
  targetUrl: string;
}

export interface AdNetworkSlot {
  id: string;
  name: string;
  network: 'adsense' | 'admob' | 'unity' | 'tiktok' | 'applovin' | 'meta' | 'vast' | 'custom';
  placement: 'banner' | 'interstitial' | 'preroll' | 'native';
  enabled: boolean;
  publisherId?: string;
  adUnitId?: string;
  scriptHtml?: string;
  vastUrl?: string;
  frequencyCapPerHour?: number;
}

export interface AdSettings {
  enabled: boolean;
  maxAdsPerVideo?: number; // 0 = aucune pub, 1..5 = limite par vidéo, -1/undefined = illimité
  antiAdBlock?: {
    enabled: boolean;
    message: string;
    strictMode: boolean;
  };
  preRoll: {
    enabled: boolean;
    title: string;
    videoUrl: string;
    vastTagUrl?: string;
    poster?: string;
    targetUrl: string;
    skipDelaySeconds: number;
    durationSeconds: number;
    frequency?: 'always' | 'every-30min' | 'once-session';
    cpm?: number;
  };
  midRoll?: {
    enabled: boolean;
    title?: string;
    videoUrl: string;
    targetUrl: string;
    intervalMinutes: number;
    skipDelaySeconds: number;
    durationSeconds: number;
    cpm?: number;
  };
  postRoll?: {
    enabled: boolean;
    title?: string;
    videoUrl: string;
    targetUrl: string;
    durationSeconds: number;
  };
  pauseBanner: {
    enabled: boolean;
    title: string;
    subtitle?: string;
    imageUrl: string;
    targetUrl: string;
    ctaText: string;
    cpc?: number;
  };
  bottomOverlay: {
    enabled: boolean;
    text: string;
    linkText: string;
    targetUrl: string;
    displayDelaySeconds?: number;
  };
  shortsAds?: {
    enabled?: boolean;
    maxAdsPerVideo?: number;
    interstitialFrequency?: number;
    midRollSeconds?: number;
    skipDelaySeconds?: number;
    durationSeconds?: number;
    title?: string;
    subtitle?: string;
    videoUrl?: string;
    poster?: string;
    targetUrl?: string;
    vipCtaText?: string;
    bannerAd?: {
      enabled?: boolean;
      text?: string;
      ctaText?: string;
    };
  };
  popUnder?: {
    enabled: boolean;
    targetUrl: string;
    triggerEveryClicks: number;
    cooldownHours: number;
  };
  displayBanners?: {
    headerBanner: {
      enabled: boolean;
      type: 'image' | 'script';
      imageUrl?: string;
      targetUrl?: string;
      scriptCode?: string;
    };
    underPlayerBanner: {
      enabled: boolean;
      type: 'image' | 'script';
      imageUrl?: string;
      targetUrl?: string;
      scriptCode?: string;
    };
    sidebarBanner: {
      enabled: boolean;
      type: 'image' | 'script';
      imageUrl?: string;
      targetUrl?: string;
      scriptCode?: string;
    };
  };
  bannerSlots?: Record<string, {
    id: string;
    enabled: boolean;
    label?: string;
    imageUrl?: string;
    targetUrl?: string;
    htmlCode?: string;
    maxHeightPx?: number;
  }>;
  sliderAds?: Array<{
    id: string;
    enabled: boolean;
    title: string;
    subtitle?: string;
    ctaText?: string;
    imageUrl: string;
    targetUrl: string;
    pages: 'all' | 'home' | 'movies' | 'series' | 'animes' | 'dramas';
  }>;
  customScripts?: {
    headerScript?: string;
    footerScript?: string;
  };
  adNetworks?: AdNetworkSlot[];
  proStrategy?: {
    hilltopAds?: {
      enabled: boolean;
      vastEnabled?: boolean;
      bannerEnabled?: boolean;
      vastTagUrl: string;
      skipDelaySeconds?: number;
      frequencyMinutes?: number;
      directLinkUrl?: string;
      multiTagBanner300x100Html?: string;
    };
    monetag?: {
      enabled: boolean;
      smartLinkUrl: string;
      cooldownMinutes?: number;
      scriptHtml?: string;
    };
    exoClickAdult?: {
      enabled: boolean;
      vastTagUrl: string;
      skipDelaySeconds?: number;
      frequencyMinutes?: number;
      midRollEnabled?: boolean;
      postRollEnabled?: boolean;
      bannerZoneId?: string;
      bannerHtml?: string;
    };
  };
  campaigns?: AdCampaign[];
}

export interface RadarMediaItem {
  id: string;
  title: string;
  originalTitle?: string;
  type: MediaType;
  category: 'anime' | 'series' | 'movie';
  platforms: string[];
  era: 'trending' | 'anticipated' | 'classic';
  year: number;
  rating: number;
  popularityBadge: string;
  demandReason: string;
  genres: string[];
  synopsis: string;
  poster: string;
  backdrop: string;
  defaultSearchQuery: string;
  inCatalog?: boolean;
  catalogItemId?: string;
  isResolvingSource?: boolean;
  sourceCandidate?: {
    newsId: string;
    url: string;
    title: string;
    type: MediaType;
    year?: string;
    poster?: string;
  } | null;
}

