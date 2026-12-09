import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';
import { extractStreamLocally } from './nativeStreamExtractor';
import { saveOfflineDownload } from './downloadsDb';

export interface DownloadProgressEvent {
  downloadId: string;
  progress: number;
  bytesDownloaded: number;
  totalBytes: number;
  status: 'downloading' | 'completed' | 'error';
}

export interface NativeDownloadResult {
  downloadId: string;
  fileName: string;
  filePath: string;
  localUri: string;
  publicUri: string;
  sizeBytes: number;
}

interface NativeDownloaderPluginInterface {
  downloadVideo(options: {
    downloadId: string;
    url: string;
    fileName: string;
    referer?: string;
    userAgent?: string;
  }): Promise<NativeDownloadResult>;
  cancelDownload(options: { downloadId: string }): Promise<void>;
  deleteDownload(options: { filePath?: string; publicUri?: string }): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

const NativeDownloader = registerPlugin<NativeDownloaderPluginInterface>('NativeDownloader');

export function unwrapProxyStreamUrl(
  rawUrl: string,
  headers?: Record<string, string>
): { url: string; headers?: Record<string, string> } {
  try {
    if (rawUrl.includes('/api/proxy-stream')) {
      const parsed = new URL(rawUrl, 'http://localhost');
      const inner = parsed.searchParams.get('url');
      const ref = parsed.searchParams.get('referer');
      if (inner) {
        return {
          url: inner,
          headers: ref ? { ...(headers || {}), Referer: ref } : headers,
        };
      }
    }
  } catch {
    // ignore URL parse error
  }
  return { url: rawUrl, headers };
}

export async function resolveDownloadableStream(
  candidateUrls: string[],
  apiBaseUrl: string
): Promise<{ url: string; headers?: Record<string, string> } | null> {
  for (const rawCandidate of candidateUrls) {
    if (!rawCandidate) continue;
    try {
      const localRes = await extractStreamLocally(rawCandidate).catch(() => null);
      if (
        localRes?.streamUrl &&
        !localRes.streamUrl.includes('/sample.mp4') &&
        !localRes.streamUrl.includes('BigBuckBunny')
      ) {
        return unwrapProxyStreamUrl(localRes.streamUrl, localRes.headers);
      }

      const resp = await fetch(`${apiBaseUrl}/api/stream-url?url=${encodeURIComponent(rawCandidate)}`);
      const data = await resp.json();
      if (
        data?.success &&
        data?.streamUrl &&
        !data.streamUrl.includes('/sample.mp4') &&
        !data.streamUrl.includes('BigBuckBunny')
      ) {
        return unwrapProxyStreamUrl(data.streamUrl);
      }
    } catch {
      // try next server
    }
  }
  return null;
}

export async function startVideoDownload(options: {
  downloadId: string;
  streamUrl: string;
  fileName: string;
  headers?: Record<string, string>;
  onProgress?: (pct: number) => void;
}): Promise<NativeDownloadResult> {
  const { url, headers } = unwrapProxyStreamUrl(options.streamUrl, options.headers);
  const referer = headers?.Referer || headers?.referer || '';
  const userAgent = headers?.['User-Agent'] || headers?.['user-agent'] || '';

  if (Capacitor.isNativePlatform()) {
    let listener: PluginListenerHandle | null = null;
    try {
      listener = await NativeDownloader.addListener('downloadProgress', (ev) => {
        if (ev.downloadId === options.downloadId && options.onProgress) {
          options.onProgress(ev.progress);
        }
      });
      return await NativeDownloader.downloadVideo({
        downloadId: options.downloadId,
        url,
        fileName: options.fileName,
        referer,
        userAgent,
      });
    } finally {
      if (listener) {
        await listener.remove().catch(() => {});
      }
    }
  }

  // Web browser fallback for direct MP4
  if (url.toLowerCase().includes('.m3u8')) {
    throw new Error('Le téléchargement hors-ligne des flux HLS (.m3u8) nécessite l’application Android.');
  }

  options.onProgress?.(15);
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const blob = await resp.blob();
  options.onProgress?.(95);
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = options.fileName.endsWith('.mp4') ? options.fileName : `${options.fileName}.mp4`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  options.onProgress?.(100);

  return {
    downloadId: options.downloadId,
    fileName: a.download,
    filePath: '',
    localUri: url,
    publicUri: '',
    sizeBytes: blob.size,
  };
}

export async function deleteNativeDownload(filePath?: string, publicUri?: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await NativeDownloader.deleteDownload({ filePath, publicUri }).catch(() => {});
}

export interface ActiveDownloadItem {
  id: string;
  mediaId: string;
  title: string;
  episodeTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  type: 'movie' | 'series';
  poster: string;
  backdrop?: string;
  progress: number;
  status: 'resolving' | 'downloading' | 'error';
  errorMessage?: string;
}

const activeDownloadsMap = new Map<string, ActiveDownloadItem>();
const listeners = new Set<(list: ActiveDownloadItem[]) => void>();

function notifyActiveDownloads() {
  const snapshot = Array.from(activeDownloadsMap.values());
  listeners.forEach((cb) => cb(snapshot));
}

export function getActiveDownloads(): ActiveDownloadItem[] {
  return Array.from(activeDownloadsMap.values());
}

export function subscribeActiveDownloads(cb: (list: ActiveDownloadItem[]) => void): () => void {
  listeners.add(cb);
  cb(getActiveDownloads());
  return () => {
    listeners.delete(cb);
  };
}

export async function cancelActiveDownload(downloadId: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await NativeDownloader.cancelDownload({ downloadId }).catch(() => {});
  }
  activeDownloadsMap.delete(downloadId);
  notifyActiveDownloads();
}

export async function enqueueVideoDownload(params: {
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
  resolvedStreamUrl?: string | null;
  streamHeaders?: Record<string, string>;
  candidateUrls: string[];
  apiBaseUrl: string;
  onSuccess?: () => void;
  onError?: (msg: string) => void;
}): Promise<void> {
  if (activeDownloadsMap.has(params.id)) return;

  activeDownloadsMap.set(params.id, {
    id: params.id,
    mediaId: params.mediaId,
    title: params.title,
    episodeTitle: params.episodeTitle,
    seasonNumber: params.seasonNumber,
    episodeNumber: params.episodeNumber,
    type: params.type,
    poster: params.poster,
    backdrop: params.backdrop,
    progress: 0,
    status: 'resolving',
  });
  notifyActiveDownloads();

  try {
    let target: { url: string; headers?: Record<string, string> } | null = null;
    if (
      params.resolvedStreamUrl &&
      !params.resolvedStreamUrl.includes('/sample.mp4') &&
      !params.resolvedStreamUrl.includes('BigBuckBunny')
    ) {
      target = unwrapProxyStreamUrl(params.resolvedStreamUrl, params.streamHeaders);
    } else {
      target = await resolveDownloadableStream(params.candidateUrls, params.apiBaseUrl);
    }

    if (!target || !target.url) {
      throw new Error('Aucune source vidéo téléchargeable trouvée.');
    }

    const current = activeDownloadsMap.get(params.id);
    if (!current) return; // cancelled while resolving
    activeDownloadsMap.set(params.id, { ...current, status: 'downloading', progress: 1 });
    notifyActiveDownloads();

    const dlResult = await startVideoDownload({
      downloadId: params.id,
      streamUrl: target.url,
      fileName: params.fileName,
      headers: target.headers,
      onProgress: (pct) => {
        const entry = activeDownloadsMap.get(params.id);
        if (entry) {
          activeDownloadsMap.set(params.id, { ...entry, status: 'downloading', progress: pct });
          notifyActiveDownloads();
        }
      },
    });

    saveOfflineDownload({
      id: params.id,
      mediaId: params.mediaId,
      title: params.title,
      episodeTitle: params.episodeTitle,
      seasonNumber: params.seasonNumber,
      episodeNumber: params.episodeNumber,
      type: params.type,
      poster: params.poster,
      backdrop: params.backdrop,
      fileName: dlResult.fileName,
      filePath: dlResult.filePath,
      localUri: dlResult.localUri,
      publicUri: dlResult.publicUri,
      sizeBytes: dlResult.sizeBytes,
      downloadedAt: new Date().toISOString(),
    });

    activeDownloadsMap.delete(params.id);
    notifyActiveDownloads();
    params.onSuccess?.();
  } catch (err: any) {
    const msg = err?.message || 'Erreur réseau';
    activeDownloadsMap.delete(params.id);
    notifyActiveDownloads();
    params.onError?.(msg);
  }
}
