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
      if (localRes) {
        const bestLocal =
          localRes.fallbackUrl &&
          !localRes.fallbackUrl.includes('/sample.mp4') &&
          !localRes.fallbackUrl.includes('BigBuckBunny')
            ? localRes.fallbackUrl
            : localRes.streamUrl;
        if (bestLocal && !bestLocal.includes('/sample.mp4') && !bestLocal.includes('BigBuckBunny')) {
          return unwrapProxyStreamUrl(bestLocal, localRes.headers);
        }
      }

      const cleanTarget = rawCandidate.includes('/api/proxy-stream')
        ? unwrapProxyStreamUrl(rawCandidate).url
        : rawCandidate;
      const isDirectAlready = /\.(mp4|m3u8|ts|webm)(\?|$)/i.test(cleanTarget);
      if (isDirectAlready && !cleanTarget.includes('/sample.mp4')) {
        return unwrapProxyStreamUrl(cleanTarget);
      }

      const resp = await fetch(`${apiBaseUrl}/api/stream-url?url=${encodeURIComponent(cleanTarget)}`);
      const data = await resp.json();
      const chosenApiUrl = data?.mp4Url || data?.streamUrl;
      if (
        data?.success &&
        chosenApiUrl &&
        !chosenApiUrl.includes('/sample.mp4') &&
        !chosenApiUrl.includes('BigBuckBunny')
      ) {
        return unwrapProxyStreamUrl(chosenApiUrl, data?.headers);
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
  apiBaseUrl?: string;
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

  // Web browser fallback for direct MP4 / WebM via proxy download attachment (bypasses CORS cleanly)
  if (url.toLowerCase().includes('.m3u8')) {
    throw new Error('Le téléchargement hors-ligne des flux HLS (.m3u8) nécessite l’application Android.');
  }

  const dlFileName = options.fileName.endsWith('.mp4') ? options.fileName : `${options.fileName}.mp4`;
  const proxyDownloadUrl = options.apiBaseUrl
    ? `${options.apiBaseUrl}/api/proxy-stream?url=${encodeURIComponent(url)}${
        referer ? `&referer=${encodeURIComponent(referer)}` : ''
      }&download=1&filename=${encodeURIComponent(dlFileName)}`
    : url;

  options.onProgress?.(20);
  const probe = await fetch(proxyDownloadUrl, { headers: { Range: 'bytes=0-1023' } }).catch(() => null);
  if (probe && !probe.ok && probe.status !== 206) {
    throw new Error(`HTTP ${probe.status}`);
  }
  options.onProgress?.(85);
  const a = document.createElement('a');
  a.href = proxyDownloadUrl;
  a.download = dlFileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  options.onProgress?.(100);

  return {
    downloadId: options.downloadId,
    fileName: dlFileName,
    filePath: '',
    localUri: url,
    publicUri: proxyDownloadUrl,
    sizeBytes: 0,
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
      apiBaseUrl: params.apiBaseUrl,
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
