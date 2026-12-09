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
