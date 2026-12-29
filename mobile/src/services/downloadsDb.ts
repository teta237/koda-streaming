export interface OfflineDownloadItem {
  id: string;
  mediaId: string;
  title: string;
  episodeTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  type: 'movie' | 'series';
  poster: string;
  backdrop?: string;
  fileName: string;
  filePath: string;
  localUri: string;
  publicUri?: string;
  sizeBytes: number;
  downloadedAt: string;
}

const STORAGE_KEY = 'koda_offline_downloads_v1';
const DAILY_QUOTA_KEY = 'koda_daily_downloads_v2';
const DAILY_REWARDED_QUOTA_KEY = 'koda_daily_rewarded_downloads_v1';
export const MAX_DAILY_REWARDED_DOWNLOADS = 3;

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface DailyQuotaState {
  date: string;
  ids: string[];
}

function readDailyQuotaState(): DailyQuotaState {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(DAILY_QUOTA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === today && Array.isArray(parsed.ids)) {
        return { date: today, ids: parsed.ids.map(String) };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { date: today, ids: [] };
}

export function getDailyDownloadCount(): number {
  const today = getTodayDateKey();
  const state = readDailyQuotaState();
  const ids = new Set<string>(state.ids);
  // Inclut aussi tout fichier déjà enregistré aujourd'hui dans downloadsDb
  for (const item of getOfflineDownloads()) {
    if (item.downloadedAt && item.downloadedAt.slice(0, 10) === today) {
      ids.add(item.id);
    }
  }
  return ids.size;
}

export function recordDailyDownload(downloadId: string): number {
  const today = getTodayDateKey();
  const state = readDailyQuotaState();
  const ids = new Set<string>(state.ids);
  if (downloadId) ids.add(downloadId);
  const next: DailyQuotaState = { date: today, ids: Array.from(ids) };
  try {
    localStorage.setItem(DAILY_QUOTA_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next.ids.length;
}

export function removeDailyDownload(downloadId: string): number {
  const today = getTodayDateKey();
  const state = readDailyQuotaState();
  const ids = state.ids.filter((id) => id !== downloadId);
  const next: DailyQuotaState = { date: today, ids };
  try {
    localStorage.setItem(DAILY_QUOTA_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next.ids.length;
}

export function checkFreeDownloadQuota(
  dailyLimit: number = 2,
  activeIds: string[] = []
): { allowed: boolean; used: number; limit: number } {
  const limit = Math.max(1, Number(dailyLimit) || 2);
  const today = getTodayDateKey();
  const state = readDailyQuotaState();
  const ids = new Set<string>(state.ids);
  for (const item of getOfflineDownloads()) {
    if (item.downloadedAt && item.downloadedAt.slice(0, 10) === today) {
      ids.add(item.id);
    }
  }
  for (const activeId of activeIds) {
    if (activeId) ids.add(activeId);
  }
  const used = ids.size;
  return { allowed: used < limit, used, limit };
}

function readDailyRewardedState(): DailyQuotaState {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(DAILY_REWARDED_QUOTA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === today && Array.isArray(parsed.ids)) {
        return { date: today, ids: parsed.ids.map(String) };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { date: today, ids: [] };
}

export function getDailyRewardedDownloadCount(): number {
  return readDailyRewardedState().ids.length;
}

export function recordDailyRewardedDownload(downloadId: string): number {
  const today = getTodayDateKey();
  const state = readDailyRewardedState();
  const ids = new Set<string>(state.ids);
  ids.add(downloadId || `reward_${Date.now()}`);
  const next: DailyQuotaState = { date: today, ids: Array.from(ids) };
  try {
    localStorage.setItem(DAILY_REWARDED_QUOTA_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next.ids.length;
}

export function checkRewardedDownloadQuota(
  maxRewardedPerDay: number = MAX_DAILY_REWARDED_DOWNLOADS
): { allowed: boolean; used: number; remaining: number; limit: number } {
  const limit = Math.max(1, Number(maxRewardedPerDay) || MAX_DAILY_REWARDED_DOWNLOADS);
  const used = getDailyRewardedDownloadCount();
  const remaining = Math.max(0, limit - used);
  return { allowed: used < limit, used, remaining, limit };
}

export function buildDownloadKey(
  mediaId: string,
  seasonNumber?: number,
  episodeNumber?: number
): string {
  if (seasonNumber !== undefined && episodeNumber !== undefined) {
    return `${mediaId}__s${seasonNumber}_e${episodeNumber}`;
  }
  return mediaId;
}

export function getOfflineDownloads(): OfflineDownloadItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getOfflineDownloadById(id: string): OfflineDownloadItem | undefined {
  return getOfflineDownloads().find((item) => item.id === id);
}

export function saveOfflineDownload(entry: OfflineDownloadItem): OfflineDownloadItem[] {
  const list = getOfflineDownloads().filter((x) => x.id !== entry.id);
  const next = [entry, ...list];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function removeOfflineDownload(id: string): OfflineDownloadItem[] {
  const next = getOfflineDownloads().filter((x) => x.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 Mo';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} Go`;
  }
  return `${Math.max(1, Math.round(mb))} Mo`;
}
