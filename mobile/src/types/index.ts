export type MediaType = 'movie' | 'series';
export type VideoQuality = '4K ULTRA HD' | '1080p FHD' | '720p HD' | string;

export interface ServerSource {
  id: string;
  name: string;
  host: string;
  quality: string;
  language?: string;
  embedUrl: string;
  directUrl?: string;
  pingMs?: number;
  status?: 'online' | 'slow' | 'offline';
}

export interface Episode {
  id: string;
  seasonNumber?: number;
  episodeNumber: number;
  title: string;
  duration: string;
  thumbnail: string;
  synopsis: string;
  servers?: ServerSource[];
  directVideoUrl?: string;
  embedUrl?: string;
  isFree?: boolean;
  isLocked?: boolean;
}

export interface Season {
  seasonNumber: number;
  title: string;
  episodesCount: number;
  episodes: Episode[];
}

export interface CastMember {
  name: string;
  character?: string;
  avatar: string;
}

export interface MediaItem {
  id: string;
  title: string;
  originalTitle?: string;
  type: MediaType;
  year: number;
  rating: number; // e.g. 6.8 or 9.5
  ratingsCount?: string; // e.g. "215876 people rated"
  duration: string; // e.g. "1 h 43 m"
  ageRating?: string; // e.g. "R", "PG-13", "Tous publics"
  country?: string; // e.g. "United States", "France"
  quality: VideoQuality;
  synopsis: string;
  genres: string[];
  poster: string;
  backdrop: string;
  trailerUrl?: string;
  directVideoUrl?: string;
  platform?: string;
  platforms?: string[];
  imdbRating?: number;
  director?: string;
  writers?: string;
  trailerKey?: string;
  castDetailed?: Array<{ name: string; character?: string; photoUrl?: string }>;
  servers: ServerSource[];
  seasons?: Season[];
  cast?: CastMember[];
  badge?: string; // e.g. "En français", "Limited Free"
  featured?: boolean;
  top10Rank?: number;
  isPublished?: boolean;
  publishedAt?: string;
  category?: string;
  [key: string]: any;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: string;
  billingPeriod: string;
  badge?: string;
  popular?: boolean;
  features: string[];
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

export interface AdConfig {
  enabled: boolean;
  maxAdsPerVideo?: number;
  preRoll?: {
    enabled: boolean;
    title: string;
    videoUrl: string;
    poster: string;
    targetUrl: string;
    skipDelaySeconds: number;
    durationSeconds: number;
  };
  midRoll?: {
    enabled: boolean;
    frequencyMinutes?: number;
    skipDelaySeconds?: number;
    cuePointsPercent?: number[];
  };
  pauseBanner?: {
    enabled: boolean;
    title: string;
    subtitle: string;
    imageUrl: string;
    targetUrl: string;
    ctaText: string;
  };
  bottomOverlay?: {
    enabled: boolean;
    text: string;
    linkText: string;
    targetUrl: string;
    imageUrl?: string;
    scriptHtml?: string;
    adultScriptHtml?: string;
    useNetworkScript?: boolean;
    enableInAdult?: boolean;
    durationSeconds?: number;
    closeDelaySeconds?: number;
  };
  topOverlay?: {
    enabled: boolean;
    text: string;
    linkText: string;
    targetUrl: string;
    imageUrl?: string;
    scriptHtml?: string;
    adultScriptHtml?: string;
    useNetworkScript?: boolean;
    enableInAdult?: boolean;
    intervalMinutes?: number;
    durationSeconds?: number;
    closeDelaySeconds?: number;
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
  adNetworks?: AdNetworkSlot[];
  bannerSlots?: Record<string, any>;
  proStrategy?: {
    hilltopAds?: {
      enabled: boolean;
      vastEnabled?: boolean;
      midRollEnabled?: boolean;
      postRollEnabled?: boolean;
      bannerEnabled?: boolean;
      vastTagUrl: string;
      skipDelaySeconds?: number;
      frequencyMinutes?: number;
      directLinkUrl?: string;
      multiTagBanner300x100Html?: string;
      pauseBanner300x250Html?: string;
      shortsVastTagUrl?: string;
    };
    monetag?: {
      enabled: boolean;
      smartLinkUrl: string;
      cooldownMinutes?: number;
      scriptHtml?: string;
    };
    exoClickAdult?: {
      enabled: boolean;
      preRollEnabled?: boolean;
      vastTagUrl: string;
      skipDelaySeconds?: number;
      frequencyMinutes?: number;
      midRollEnabled?: boolean;
      postRollEnabled?: boolean;
      bannerZoneId?: string;
      bannerHtml?: string;
    };
  };
  sliderAds?: Array<{
    id: string;
    enabled: boolean;
    title: string;
    subtitle?: string;
    ctaText?: string;
    imageUrl: string;
    targetUrl: string;
    pages?: 'all' | 'home' | 'movies' | 'series' | 'animes' | 'dramas';
  }>;
  customScripts?: {
    headerScript?: string;
    footerScript?: string;
  };
}

export interface CategoryInfo {
  id: string;
  name: string;
  slug: string;
  count?: number;
  icon?: string;
}

export interface MovieBoxSections {
  top10?: MediaItem[];
  recent?: MediaItem[];
  series?: MediaItem[];
  highDef?: MediaItem[];
  trending?: MediaItem[];
  animes?: MediaItem[];
  tvSeries?: MediaItem[];
  boxOffice?: MediaItem[];
  horror?: MediaItem[];
  scifi?: MediaItem[];
  action?: MediaItem[];
  animation?: MediaItem[];
  thriller?: MediaItem[];
  comedy?: MediaItem[];
  swimming?: MediaItem[];
  kDrama?: MediaItem[];
  freeNow?: MediaItem[];
  [key: string]: MediaItem[] | undefined;
}
