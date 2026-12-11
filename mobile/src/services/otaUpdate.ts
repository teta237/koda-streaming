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

export const CURRENT_APK_VERSION = '1.0.5';

export function compareSemver(a: string, b: string): number {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function checkApkUpdate(forceCheck = false): Promise<ApkUpdateInfo | null> {
  try {
    const base = getBaseApiUrl();
    const resp = await fetch(`${base}/api/app-config?t=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    const cfg = data?.config;
    if (!cfg || !cfg.latestAppVersion || !cfg.updateUrl) return null;

    const latest = String(cfg.latestAppVersion).trim();
    const saved = localStorage.getItem('koda_apk_version') || '';
    // Always take the highest between compiled CURRENT_APK_VERSION and saved version (prevents stale localStorage loop after APK upgrade!)
    const installed = compareSemver(CURRENT_APK_VERSION, saved) >= 0 ? CURRENT_APK_VERSION : saved;
    if (saved !== installed) {
      try { localStorage.setItem('koda_apk_version', installed); } catch {}
    }
    if (!forceCheck && compareSemver(latest, installed) <= 0) return null;
    if (forceCheck && compareSemver(latest, installed) <= 0) return null;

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
