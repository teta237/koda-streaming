import { Capacitor, registerPlugin } from '@capacitor/core';
import { getBaseApiUrl } from './api';

interface OtaUpdateNativePlugin {
  getCurrentVersion(): Promise<{ version: string; path: string }>;
  downloadAndApply(options: {
    version: string;
    files: Array<{ path: string; url: string }>;
  }): Promise<{ success: boolean; version: string; path: string }>;
  setOrientation(options: { mode: 'landscape' | 'portrait' }): Promise<void>;
  installApk(options: { url: string }): Promise<{ success: boolean }>;
  addListener(
    eventName: 'apkDownloadProgress',
    listenerFunc: (data: { percent: number }) => void
  ): Promise<{ remove: () => void }>;
}

const OtaUpdate = registerPlugin<OtaUpdateNativePlugin>('OtaUpdate');

export async function setNativeOrientation(mode: 'landscape' | 'portrait'): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await OtaUpdate.setOrientation({ mode });
    } catch {}
  }
  if (typeof window !== 'undefined' && window.screen?.orientation) {
    try {
      if (mode === 'landscape' && typeof (window.screen.orientation as any).lock === 'function') {
        await (window.screen.orientation as any).lock('landscape');
      } else if (mode === 'portrait' && typeof (window.screen.orientation as any).unlock === 'function') {
        (window.screen.orientation as any).unlock();
      }
    } catch {}
  }
}

export interface OtaUpdateInfo {
  updateAvailable: boolean;
  latestVersion: string;
  notes?: string;
  publishedAt?: string;
  files: Array<{ path: string; url: string }>;
}

const LOCAL_VERSION_KEY = 'koda_ota_version';

export async function getInstalledOtaVersion(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await OtaUpdate.getCurrentVersion();
      if (res?.version) return res.version;
    } catch {}
  }
  return localStorage.getItem(LOCAL_VERSION_KEY) || '1.0.0';
}

export async function checkOtaUpdate(): Promise<OtaUpdateInfo | null> {
  try {
    const base = getBaseApiUrl();
    const currentVersion = await getInstalledOtaVersion();
    const resp = await fetch(
      `${base}/api/mobile/ota/check?currentVersion=${encodeURIComponent(currentVersion)}`
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    if (data?.success && data.updateAvailable) {
      return {
        updateAvailable: true,
        latestVersion: data.latestVersion,
        notes: data.notes,
        publishedAt: data.publishedAt,
        files: Array.isArray(data.files) ? data.files : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function applyOtaUpdate(info: OtaUpdateInfo): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    if (!info.files || info.files.length === 0) return false;
    await OtaUpdate.downloadAndApply({
      version: info.latestVersion,
      files: info.files,
    });
    localStorage.setItem(LOCAL_VERSION_KEY, info.latestVersion);
    return true;
  } else {
    localStorage.setItem(LOCAL_VERSION_KEY, info.latestVersion);
    window.location.reload();
    return true;
  }
}

export interface ApkUpdateInfo {
  updateAvailable: boolean;
  latestVersion: string;
  apkUrl: string;
  changelog?: string;
  forceUpdate: boolean;
}

export const CURRENT_APK_VERSION = '1.0.3';

export async function checkApkUpdate(forceCheck = false): Promise<ApkUpdateInfo | null> {
  try {
    const base = getBaseApiUrl();
    const resp = await fetch(`${base}/api/app-config?t=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    const cfg = data?.config;
    if (!cfg || !cfg.latestAppVersion || !cfg.updateUrl) return null;

    const latest = String(cfg.latestAppVersion).trim();
    const installed = localStorage.getItem('koda_apk_version') || CURRENT_APK_VERSION;
    if (!forceCheck && latest === installed) return null;

    const apkUrl = cfg.updateUrl.startsWith('http')
      ? cfg.updateUrl
      : `${base}${cfg.updateUrl.startsWith('/') ? '' : '/'}${cfg.updateUrl}`;

    return {
      updateAvailable: true,
      latestVersion: latest,
      apkUrl,
      changelog: cfg.updateChangelog || 'Nouvelle mise à jour Koda disponible.',
      forceUpdate: Boolean(cfg.forceUpdate),
    };
  } catch {
    return null;
  }
}

export async function installApkUpdate(
  apkUrl: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    let listenerHandle: { remove: () => void } | null = null;
    try {
      if (onProgress) {
        listenerHandle = await OtaUpdate.addListener('apkDownloadProgress', (data) => {
          onProgress(data?.percent ?? 0);
        });
      }
      await OtaUpdate.installApk({ url: apkUrl });
    } finally {
      try {
        listenerHandle?.remove();
      } catch {}
    }
  } else {
    window.open(apkUrl, '_blank');
  }
}
