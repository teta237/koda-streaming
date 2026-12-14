export type PreferredQuality = 'auto' | '360p' | '480p' | '720p' | '1080p';
export type AppLanguage = 'fr' | 'en';

export interface UserSettings {
  preferredQuality: PreferredQuality;
  dataSaver: boolean;
  language: AppLanguage;
  autoPlayNext: boolean;
  downloadWifiOnly: boolean;
}

const SETTINGS_STORAGE_KEY = 'koda_user_settings_v1';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  preferredQuality: 'auto',
  dataSaver: false,
  language: 'fr',
  autoPlayNext: true,
  downloadWifiOnly: false,
};

type SettingsListener = (settings: UserSettings) => void;
const listeners = new Set<SettingsListener>();

export function getUserSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed = JSON.parse(raw);
    const quality: PreferredQuality = ['auto', '360p', '480p', '720p', '1080p'].includes(
      parsed?.preferredQuality
    )
      ? parsed.preferredQuality
      : 'auto';
    const language: AppLanguage = parsed?.language === 'en' ? 'en' : 'fr';
    return {
      preferredQuality: quality,
      dataSaver: Boolean(parsed?.dataSaver),
      language,
      autoPlayNext: parsed?.autoPlayNext !== undefined ? Boolean(parsed.autoPlayNext) : true,
      downloadWifiOnly: Boolean(parsed?.downloadWifiOnly),
    };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function updateUserSettings(patch: Partial<UserSettings>): UserSettings {
  const next: UserSettings = {
    ...getUserSettings(),
    ...patch,
  };
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((cb) => {
    try {
      cb(next);
    } catch {}
  });
  return next;
}

export function subscribeUserSettings(cb: SettingsListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function estimateLocalCacheKb(): number {
  try {
    let totalBytes = 0;
    const cacheKeys = [
      'swimbox_firestore_catalog_cache',
      'swimbox_ad_config_cache',
      'koda_notifications',
      'koda_seen_inapp_ids',
      'koda_adult_preview_cache',
    ];
    for (const k of cacheKeys) {
      const val = localStorage.getItem(k);
      if (val) totalBytes += val.length * 2;
    }
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('koda_media_overview_') ||
          k.startsWith('koda_trailer_') ||
          k.startsWith('koda_stream_cache_'))
      ) {
        const val = localStorage.getItem(k);
        if (val) totalBytes += val.length * 2;
      }
    }
    return Math.round(totalBytes / 1024);
  } catch {
    return 0;
  }
}

export function clearAppCacheOnly(): number {
  const clearedKb = estimateLocalCacheKb();
  const ephemeralExact = [
    'swimbox_firestore_catalog_cache',
    'swimbox_ad_config_cache',
    'koda_seen_inapp_ids',
    'koda_adult_preview_cache',
    'swimbox_is_vip',
  ];
  try {
    for (const k of ephemeralExact) {
      localStorage.removeItem(k);
    }
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('koda_media_overview_') ||
          k.startsWith('koda_trailer_') ||
          k.startsWith('koda_stream_cache_'))
      ) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
  return clearedKb;
}

export function resolveMaxHlsHeightCap(settings?: UserSettings): number | null {
  const s = settings || getUserSettings();
  const map: Record<PreferredQuality, number | null> = {
    auto: null,
    '360p': 360,
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
  };
  const chosen = map[s.preferredQuality];
  if (s.dataSaver) {
    if (chosen === null) return 480;
    return Math.min(chosen, 480);
  }
  return chosen;
}
