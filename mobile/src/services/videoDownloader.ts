import { Capacitor, registerPlugin, PluginListenerHandle } from '@capacitor/core';
import { extractStreamLocally } from './nativeStreamExtractor';
import { saveOfflineDownload, recordDailyDownload, checkFreeDownloadQuota } from './downloadsDb';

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
    subFolder?: string;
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
        const defaultRef = /phncdn\.com|pornhub\.com/i.test(cleanTarget)
          ? 'https://www.pornhub.com/'
          : /xvideos\.com|xvideos-cdn\.com/i.test(cleanTarget)
            ? 'https://www.xvideos.com/'
            : undefined;
        return unwrapProxyStreamUrl(cleanTarget, defaultRef ? { Referer: defaultRef } : undefined);
      }

      // Utilise /api/stream-url qui résout Films, Séries, Animés, Pornhub et XVideos (avec mp4Url prioritaire)
      const isPornhub = /pornhub\.com|phncdn\.com/i.test(cleanTarget);
      const isXvideos = /xvideos\.com|xvideos-cdn\.com/i.test(cleanTarget);
      const resp = await fetch(`${apiBaseUrl}/api/stream-url?url=${encodeURIComponent(cleanTarget)}`);
      const data = await resp.json();
      const chosenApiUrl = data?.mp4Url || data?.streamUrl;
      if (
        data?.success &&
        chosenApiUrl &&
        !chosenApiUrl.includes('/sample.mp4') &&
        !chosenApiUrl.includes('BigBuckBunny')
      ) {
        const mergedHeaders = {
          ...(isPornhub ? { Referer: 'https://www.pornhub.com/' } : {}),
          ...(isXvideos ? { Referer: 'https://www.xvideos.com/' } : {}),
          ...(data?.headers || {}),
        };
        return unwrapProxyStreamUrl(chosenApiUrl, Object.keys(mergedHeaders).length ? mergedHeaders : undefined);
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
  subFolder?: string;
  headers?: Record<string, string>;
  apiBaseUrl?: string;
  onProgress?: (pct: number, bytesDownloaded?: number, totalBytes?: number) => void;
}): Promise<NativeDownloadResult> {
  const { url, headers } = unwrapProxyStreamUrl(options.streamUrl, options.headers);
  const autoRef =
    /phncdn\.com|pornhub\.com/i.test(url)
      ? 'https://www.pornhub.com/'
      : /xvideos\.com|xvideos-cdn\.com/i.test(url)
        ? 'https://www.xvideos.com/'
        : '';
  const referer = headers?.Referer || headers?.referer || autoRef;
  const userAgent = headers?.['User-Agent'] || headers?.['user-agent'] || '';

  if (Capacitor.isNativePlatform()) {
    let listener: PluginListenerHandle | null = null;
    try {
      listener = await NativeDownloader.addListener('downloadProgress', (ev) => {
        if (ev.downloadId === options.downloadId && options.onProgress) {
          options.onProgress(ev.progress, ev.bytesDownloaded, ev.totalBytes);
        }
      });
      return await NativeDownloader.downloadVideo({
        downloadId: options.downloadId,
        url,
        fileName: options.fileName,
        subFolder: options.subFolder || '',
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
  bytesDownloaded?: number;
  totalBytes?: number;
  speedBytesPerSec?: number;
  status: 'queued' | 'resolving' | 'downloading' | 'paused' | 'error';
  errorMessage?: string;
}

export function formatDownloadSpeed(bytesPerSec?: number): string {
  if (!bytesPerSec || !Number.isFinite(bytesPerSec) || bytesPerSec < 512) return '';
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(2).replace('.', ',')} Mo/s`;
  }
  return `${Math.max(1, Math.round(bytesPerSec / 1024))} Ko/s`;
}

type EnqueueDownloadParams = {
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
  subFolder?: string;
  resolvedStreamUrl?: string | null;
  streamHeaders?: Record<string, string>;
  candidateUrls: string[];
  apiBaseUrl: string;
  isVip?: boolean;
  maxDailyDownloads?: number;
  bypassQuotaOnce?: boolean;
  onQuotaExceeded?: () => void;
  onSuccess?: () => void;
  onError?: (msg: string) => void;
};

const activeDownloadsMap = new Map<string, ActiveDownloadItem>();
const savedParamsMap = new Map<string, EnqueueDownloadParams>();
const pausedIdsSet = new Set<string>();
const speedWindowMap = new Map<string, Array<{ t: number; bytes: number }>>();
const serialQueueIds: string[] = [];
let runningDownloadId: string | null = null;
const listeners = new Set<(list: ActiveDownloadItem[]) => void>();
let notifyTimer: ReturnType<typeof setTimeout> | null = null;
let lastNotifyAt = 0;

function notifyActiveDownloads(immediate = false) {
  const now = Date.now();
  const flush = () => {
    notifyTimer = null;
    lastNotifyAt = Date.now();
    const snapshot = Array.from(activeDownloadsMap.values());
    listeners.forEach((cb) => cb(snapshot));
  };
  if (immediate || now - lastNotifyAt >= 600) {
    if (notifyTimer) {
      clearTimeout(notifyTimer);
      notifyTimer = null;
    }
    flush();
  } else if (!notifyTimer) {
    notifyTimer = setTimeout(flush, 600 - (now - lastNotifyAt));
  }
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

function pumpSerialDownloadQueue() {
  if (runningDownloadId) return;
  while (serialQueueIds.length > 0) {
    const nextId = serialQueueIds.shift()!;
    if (pausedIdsSet.has(nextId)) continue;
    const params = savedParamsMap.get(nextId);
    if (!params) continue;
    runningDownloadId = nextId;
    void executeSingleDownload(params).finally(() => {
      if (runningDownloadId === nextId) {
        runningDownloadId = null;
      }
      pumpSerialDownloadQueue();
    });
    return;
  }
}

export async function pauseActiveDownload(downloadId: string): Promise<void> {
  const existing = activeDownloadsMap.get(downloadId);
  if (!existing || existing.status === 'paused') return;
  pausedIdsSet.add(downloadId);
  speedWindowMap.delete(downloadId);
  const qIdx = serialQueueIds.indexOf(downloadId);
  if (qIdx >= 0) serialQueueIds.splice(qIdx, 1);
  if (runningDownloadId === downloadId) {
    runningDownloadId = null;
    if (Capacitor.isNativePlatform()) {
      await NativeDownloader.cancelDownload({ downloadId }).catch(() => {});
    }
  }
  activeDownloadsMap.set(downloadId, {
    ...existing,
    status: 'paused',
    speedBytesPerSec: 0,
  });
  notifyActiveDownloads(true);
  pumpSerialDownloadQueue();
}

export async function resumeActiveDownload(downloadId: string): Promise<void> {
  const params = savedParamsMap.get(downloadId);
  if (!params) return;
  pausedIdsSet.delete(downloadId);
  speedWindowMap.delete(downloadId);
  const prev = activeDownloadsMap.get(downloadId);
  activeDownloadsMap.set(downloadId, {
    id: params.id,
    mediaId: params.mediaId,
    title: params.title,
    episodeTitle: params.episodeTitle,
    seasonNumber: params.seasonNumber,
    episodeNumber: params.episodeNumber,
    type: params.type,
    poster: params.poster,
    backdrop: params.backdrop,
    progress: prev?.progress || 0,
    bytesDownloaded: prev?.bytesDownloaded || 0,
    totalBytes: prev?.totalBytes || 0,
    speedBytesPerSec: 0,
    status: 'queued',
  });
  if (!serialQueueIds.includes(downloadId)) serialQueueIds.push(downloadId);
  notifyActiveDownloads(true);
  pumpSerialDownloadQueue();
}

export async function cancelActiveDownload(downloadId: string): Promise<void> {
  pausedIdsSet.delete(downloadId);
  savedParamsMap.delete(downloadId);
  speedWindowMap.delete(downloadId);
  const qIdx = serialQueueIds.indexOf(downloadId);
  if (qIdx >= 0) serialQueueIds.splice(qIdx, 1);
  if (runningDownloadId === downloadId) {
    runningDownloadId = null;
  }
  if (Capacitor.isNativePlatform()) {
    await NativeDownloader.cancelDownload({ downloadId }).catch(() => {});
  }
  activeDownloadsMap.delete(downloadId);
  notifyActiveDownloads(true);
  pumpSerialDownloadQueue();
}

export async function enqueueVideoDownload(params: EnqueueDownloadParams): Promise<void> {
  const existing = activeDownloadsMap.get(params.id);
  if (existing && existing.status !== 'paused') return;

  // Hard quota gate for guests & free users (impossible to bypass from any screen, sauf récompense pub vidéo validée 100%)
  if (!params.isVip && !params.bypassQuotaOnce && !existing) {
    const activeIds = Array.from(activeDownloadsMap.keys());
    const quota = checkFreeDownloadQuota(params.maxDailyDownloads || 2, activeIds);
    if (!quota.allowed) {
      params.onQuotaExceeded?.();
      return;
    }
  }

  pausedIdsSet.delete(params.id);
  savedParamsMap.set(params.id, params);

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
    progress: existing?.progress || 0,
    bytesDownloaded: existing?.bytesDownloaded || 0,
    totalBytes: existing?.totalBytes || 0,
    speedBytesPerSec: 0,
    status: runningDownloadId ? 'queued' : 'resolving',
  });
  if (!serialQueueIds.includes(params.id)) {
    serialQueueIds.push(params.id);
  }
  notifyActiveDownloads(true);
  pumpSerialDownloadQueue();
}

async function executeSingleDownload(params: EnqueueDownloadParams): Promise<void> {
  const initEntry = activeDownloadsMap.get(params.id);
  if (!initEntry || pausedIdsSet.has(params.id)) return;
  activeDownloadsMap.set(params.id, { ...initEntry, status: 'resolving', speedBytesPerSec: 0 });
  notifyActiveDownloads(true);

  try {
    let target: { url: string; headers?: Record<string, string> } | null = null;
    let usedInitialResolved = false;
    if (
      params.resolvedStreamUrl &&
      !params.resolvedStreamUrl.includes('/sample.mp4') &&
      !params.resolvedStreamUrl.includes('BigBuckBunny')
    ) {
      target = unwrapProxyStreamUrl(params.resolvedStreamUrl, params.streamHeaders);
      usedInitialResolved = true;
    } else {
      target = await resolveDownloadableStream(params.candidateUrls, params.apiBaseUrl);
    }

    if (!target || !target.url) {
      throw new Error('Aucune source vidéo téléchargeable trouvée.');
    }

    if (pausedIdsSet.has(params.id)) return;
    const current = activeDownloadsMap.get(params.id);
    if (!current) return; // cancelled while resolving
    speedWindowMap.set(params.id, [{ t: Date.now(), bytes: 0 }]);
    activeDownloadsMap.set(params.id, { ...current, status: 'downloading', progress: Math.max(1, current.progress || 0), speedBytesPerSec: 0 });
    notifyActiveDownloads(true);

    const runDl = (dlTarget: { url: string; headers?: Record<string, string> }) =>
      startVideoDownload({
        downloadId: params.id,
        streamUrl: dlTarget.url,
        fileName: params.fileName,
        subFolder: params.subFolder,
        headers: dlTarget.headers,
        apiBaseUrl: params.apiBaseUrl,
        onProgress: (pct, bytesDownloaded, totalBytes) => {
          if (pausedIdsSet.has(params.id)) return;
          const entry = activeDownloadsMap.get(params.id);
          if (!entry) return;
          const now = Date.now();
          let speedBytesPerSec = entry.speedBytesPerSec || 0;
          if (typeof bytesDownloaded === 'number' && bytesDownloaded > 0) {
            const win = speedWindowMap.get(params.id) || [];
            win.push({ t: now, bytes: bytesDownloaded });
            // Fenêtre glissante réelle de 4 secondes pour calculer le VRAI débit sans pic artificiel
            while (win.length > 2 && now - win[0].t > 4500) {
              win.shift();
            }
            speedWindowMap.set(params.id, win);
            const first = win[0];
            const dtSec = (now - first.t) / 1000;
            const dBytes = bytesDownloaded - first.bytes;
            if (dtSec >= 1.0 && dBytes > 0) {
              speedBytesPerSec = dBytes / dtSec;
            }
          }
          activeDownloadsMap.set(params.id, {
            ...entry,
            status: 'downloading',
            progress: pct,
            bytesDownloaded: bytesDownloaded ?? entry.bytesDownloaded,
            totalBytes: totalBytes ?? entry.totalBytes,
            speedBytesPerSec,
          });
          notifyActiveDownloads(false);
        },
      });

    let dlResult: NativeDownloadResult;
    try {
      dlResult = await runDl(target);
    } catch (firstErr) {
      if (pausedIdsSet.has(params.id)) return;
      // Fallback 1: si le téléchargement direct échoue (ex: opérateur bloquant vidzy.org sur Beauty in Black S3),
      // retente via le proxy-stream du serveur Koda
      const canRetryViaProxy =
        Boolean(params.apiBaseUrl) &&
        target.url.startsWith('http') &&
        !target.url.includes('/api/proxy-stream');
      if (canRetryViaProxy) {
        try {
          const ref = target.headers?.Referer || target.headers?.referer || '';
          const proxyUrl = `${params.apiBaseUrl}/api/proxy-stream?url=${encodeURIComponent(target.url)}${
            ref ? `&referer=${encodeURIComponent(ref)}` : ''
          }`;
          dlResult = await runDl({ url: proxyUrl });
        } catch {
          // Fallback 2: essaye les autres serveurs candidats
          const remaining = usedInitialResolved
            ? params.candidateUrls.filter((u) => u && u !== target!.url)
            : params.candidateUrls.slice(1);
          const freshTarget = remaining.length > 0
            ? await resolveDownloadableStream(remaining, params.apiBaseUrl)
            : null;
          if (!freshTarget || !freshTarget.url) {
            throw firstErr;
          }
          dlResult = await runDl(freshTarget);
        }
      } else {
        const remaining = usedInitialResolved
          ? params.candidateUrls.filter((u) => u && u !== target!.url)
          : params.candidateUrls.slice(1);
        const freshTarget = remaining.length > 0
          ? await resolveDownloadableStream(remaining, params.apiBaseUrl)
          : null;
        if (!freshTarget || !freshTarget.url) {
          throw firstErr;
        }
        dlResult = await runDl(freshTarget);
      }
    }

    if (pausedIdsSet.has(params.id)) return;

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
    // N'enregistre le quota journalier qu'une fois le fichier réellement téléchargé (un échec ou une annulation ne grille pas un essai)
    recordDailyDownload(params.id);

    activeDownloadsMap.delete(params.id);
    savedParamsMap.delete(params.id);
    speedWindowMap.delete(params.id);
    notifyActiveDownloads(true);
    params.onSuccess?.();
  } catch (err: any) {
    if (pausedIdsSet.has(params.id)) return;
    const msg = err?.message || 'Erreur réseau';
    activeDownloadsMap.delete(params.id);
    speedWindowMap.delete(params.id);
    notifyActiveDownloads(true);
    params.onError?.(msg);
  }
}

/**
 * Téléchargement en masse d'une saison complète (file intelligente : 2 épisodes simultanés en arrière-plan,
 * rangés proprement dans Downloads/Koda/<Série>_Saison_<N>/ sans avoir besoin de compresser un ZIP de plusieurs Go).
 */
export async function enqueueSeasonDownload(options: {
  items: Array<{
    id: string;
    mediaId: string;
    title: string;
    episodeTitle: string;
    seasonNumber: number;
    episodeNumber: number;
    poster: string;
    backdrop?: string;
    fileName: string;
    subFolder: string;
    candidateUrls: string[];
  }>;
  apiBaseUrl: string;
  concurrency?: number;
  onEpisodeComplete?: (done: number, total: number, epNum: number) => void;
  onAllComplete?: (succeeded: number, failed: number) => void;
}): Promise<void> {
  const queue = options.items.filter((it) => !activeDownloadsMap.has(it.id));
  if (queue.length === 0) {
    options.onAllComplete?.(0, 0);
    return;
  }

  const concurrency = Math.max(1, Math.min(2, options.concurrency || 2));
  let cursor = 0;
  let succeeded = 0;
  let failed = 0;
  let completed = 0;

  const worker = async () => {
    while (cursor < queue.length) {
      const idx = cursor++;
      const item = queue[idx];
      await enqueueVideoDownload({
        id: item.id,
        mediaId: item.mediaId,
        title: item.title,
        episodeTitle: item.episodeTitle,
        seasonNumber: item.seasonNumber,
        episodeNumber: item.episodeNumber,
        type: 'series',
        poster: item.poster,
        backdrop: item.backdrop,
        fileName: item.fileName,
        subFolder: item.subFolder,
        candidateUrls: item.candidateUrls,
        apiBaseUrl: options.apiBaseUrl,
        onSuccess: () => {
          succeeded++;
          completed++;
          options.onEpisodeComplete?.(completed, queue.length, item.episodeNumber);
        },
        onError: () => {
          failed++;
          completed++;
          options.onEpisodeComplete?.(completed, queue.length, item.episodeNumber);
        },
      });
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));
  options.onAllComplete?.(succeeded, failed);
}
