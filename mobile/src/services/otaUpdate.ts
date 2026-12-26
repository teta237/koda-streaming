import { Capacitor, registerPlugin } from '@capacitor/core';
import { getBaseApiUrl } from './api';

export interface NativeAppIdentity {
  versionName: string;
  versionCode: number;
  lastUpdateTime: number;
  otaVersion: string;
  otaPublishedAt: string;
  installedApkReleaseId: string;
  installedApkVersion: string;
}

interface OtaUpdateNativePlugin {
  getAppIdentity(): Promise<NativeAppIdentity>;
  getCurrentVersion(): Promise<{ version: string; publishedAt?: string; path: string }>;
  downloadAndApply(options: {
    version: string;
    publishedAt?: string;
    silent?: boolean;
    files: Array<{ path: string; url: string }>;
  }): Promise<{ success: boolean; version: string; publishedAt?: string; path: string; stagedForNextLaunch?: boolean }>;
  setOrientation(options: { mode: 'landscape' | 'portrait' | 'sensor' }): Promise<void>;
  installApk(options: { url: string; releaseId?: string; version?: string }): Promise<{ success: boolean }>;
  addListener(
    eventName: 'apkDownloadProgress',
    listenerFunc: (data: { percent: number }) => void
  ): Promise<{ remove: () => void }>;
}

const OtaUpdate = registerPlugin<OtaUpdateNativePlugin>('OtaUpdate');

export const CURRENT_APK_VERSION = '1.0.58';
export const CURRENT_WEB_BUNDLE_VERSION = '1.0.64';
export const CURRENT_VERSION_CODE = 58;
export const CURRENT_BUILD_TIMESTAMP = '2026-12-26T17:20:00.000Z';

const LOCAL_VERSION_KEY = 'koda_ota_version';
const LOCAL_OTA_PUBLISHED_AT_KEY = 'koda_ota_published_at';
const LOCAL_APK_VERSION_KEY = 'koda_apk_version';
const LOCAL_APK_RELEASE_KEY = 'koda_installed_apk_release_id';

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

export function maxSemver(...versions: Array<string | null | undefined>): string {
  let best = '0.0.0';
  for (const v of versions) {
    const clean = String(v || '').trim();
    if (clean && compareSemver(clean, best) > 0) {
      best = clean;
    }
  }
  return best === '0.0.0' ? CURRENT_APK_VERSION : best;
}

export async function getNativeAppIdentity(): Promise<NativeAppIdentity> {
  const safeGet = (k: string) => {
    try {
      return localStorage.getItem(k) || '';
    } catch {
      return '';
    }
  };
  const fallback: NativeAppIdentity = {
    versionName: CURRENT_APK_VERSION,
    versionCode: CURRENT_VERSION_CODE,
    lastUpdateTime: 0,
    otaVersion: safeGet(LOCAL_VERSION_KEY),
    otaPublishedAt: safeGet(LOCAL_OTA_PUBLISHED_AT_KEY),
    installedApkReleaseId: safeGet(LOCAL_APK_RELEASE_KEY),
    installedApkVersion: safeGet(LOCAL_APK_VERSION_KEY),
  };
  if (Capacitor.isNativePlatform()) {
    try {
      const nativeInfo = await OtaUpdate.getAppIdentity();
      if (nativeInfo && typeof nativeInfo === 'object') {
        return {
          versionName: nativeInfo.versionName || CURRENT_APK_VERSION,
          versionCode: Number(nativeInfo.versionCode || CURRENT_VERSION_CODE),
          lastUpdateTime: Number(nativeInfo.lastUpdateTime || 0),
          otaVersion: nativeInfo.otaVersion || '',
          otaPublishedAt: nativeInfo.otaPublishedAt || '',
          installedApkReleaseId: nativeInfo.installedApkReleaseId || '',
          installedApkVersion: nativeInfo.installedApkVersion || '',
        };
      }
    } catch {}
  }
  return fallback;
}

export async function setNativeOrientation(mode: 'landscape' | 'portrait' | 'sensor'): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await OtaUpdate.setOrientation({ mode });
    } catch {}
  }
  if (typeof window !== 'undefined' && window.screen?.orientation) {
    try {
      if (mode === 'landscape' && typeof (window.screen.orientation as any).lock === 'function') {
        await (window.screen.orientation as any).lock('landscape');
      } else if (typeof (window.screen.orientation as any).unlock === 'function') {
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

export async function getInstalledOtaVersion(): Promise<string> {
  const identity = await getNativeAppIdentity();
  let localOtaVer = '';
  try {
    localOtaVer = localStorage.getItem(LOCAL_VERSION_KEY) || '';
  } catch {}
  return maxSemver(CURRENT_APK_VERSION, identity.versionName, identity.otaVersion, localOtaVer);
}

export async function checkOtaUpdate(): Promise<OtaUpdateInfo | null> {
  try {
    const base = getBaseApiUrl();
    const identity = await getNativeAppIdentity();
    let localOtaVer = '';
    let localOtaPub = '';
    try {
      localOtaVer = localStorage.getItem(LOCAL_VERSION_KEY) || '';
      localOtaPub = localStorage.getItem(LOCAL_OTA_PUBLISHED_AT_KEY) || '';
    } catch {}

    const apkVersion = maxSemver(CURRENT_APK_VERSION, identity.versionName);
    const effectiveVersion = maxSemver(apkVersion, identity.otaVersion, localOtaVer);
    const effectivePublishedAt = identity.otaPublishedAt || localOtaPub || '';

    const qs = new URLSearchParams({
      currentVersion: effectiveVersion,
      publishedAt: effectivePublishedAt,
      apkVersion,
      apkBuiltAt: CURRENT_BUILD_TIMESTAMP,
      t: String(Date.now()),
    });

    const resp = await fetch(`${base}/api/mobile/ota/check?${qs.toString()}`, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    const files = Array.isArray(data?.files) ? data.files : [];
    if (!data?.success || !data.updateAvailable || files.length === 0) {
      return null;
    }

    const latestVersion = String(data.latestVersion || '').trim();
    const serverPublishedAt = String(data.publishedAt || '').trim();
    if (!latestVersion) return null;

    if (serverPublishedAt && effectivePublishedAt && serverPublishedAt === effectivePublishedAt) {
      return null;
    }
    const cmp = compareSemver(latestVersion, effectiveVersion);
    if (cmp < 0) {
      return null;
    }
    if (cmp === 0) {
      const refTimestamp = effectivePublishedAt || CURRENT_BUILD_TIMESTAMP;
      if (!serverPublishedAt || serverPublishedAt <= refTimestamp) {
        return null;
      }
    }

    return {
      updateAvailable: true,
      latestVersion,
      notes: data.notes,
      publishedAt: serverPublishedAt || undefined,
      files,
    };
  } catch {
    return null;
  }
}

export async function applyOtaUpdate(info: OtaUpdateInfo, options?: { silent?: boolean }): Promise<boolean> {
  const silent = Boolean(options?.silent);
  let prevVer: string | null = null;
  let prevPub: string | null = null;
  try {
    prevVer = localStorage.getItem(LOCAL_VERSION_KEY);
    prevPub = localStorage.getItem(LOCAL_OTA_PUBLISHED_AT_KEY);
    localStorage.setItem(LOCAL_VERSION_KEY, info.latestVersion);
    if (info.publishedAt) {
      localStorage.setItem(LOCAL_OTA_PUBLISHED_AT_KEY, info.publishedAt);
    } else {
      localStorage.removeItem(LOCAL_OTA_PUBLISHED_AT_KEY);
    }
  } catch {}

  try {
    if (Capacitor.isNativePlatform()) {
      if (!info.files || info.files.length === 0) {
        throw new Error('Aucun fichier OTA disponible.');
      }
      let lastErr: any = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          await OtaUpdate.downloadAndApply({
            version: info.latestVersion,
            publishedAt: info.publishedAt || '',
            silent,
            files: info.files,
          });
          return true;
        } catch (e) {
          lastErr = e;
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 1500));
          }
        }
      }
      throw lastErr || new Error('Échec du téléchargement OTA.');
    } else {
      if (!silent) {
        window.location.reload();
      }
      return true;
    }
  } catch (err) {
    try {
      if (prevVer !== null) localStorage.setItem(LOCAL_VERSION_KEY, prevVer);
      else localStorage.removeItem(LOCAL_VERSION_KEY);
      if (prevPub !== null) localStorage.setItem(LOCAL_OTA_PUBLISHED_AT_KEY, prevPub);
      else localStorage.removeItem(LOCAL_OTA_PUBLISHED_AT_KEY);
    } catch {}
    throw err;
  }
}

export interface ApkUpdateInfo {
  updateAvailable: boolean;
  latestVersion: string;
  releaseId?: string;
  apkUrl: string;
  changelog?: string;
  forceUpdate: boolean;
}

export async function checkApkUpdate(_forceCheck = false): Promise<ApkUpdateInfo | null> {
  try {
    const base = getBaseApiUrl();
    const resp = await fetch(`${base}/api/app-config?t=${Date.now()}`, { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = await resp.json();
    const cfg = data?.config;
    if (!cfg || !cfg.latestAppVersion || !cfg.updateUrl) return null;

    const latest = String(cfg.latestAppVersion).trim();
    const latestReleaseId = String(cfg.apkPublishedAt || '').trim();
    const latestVersionCode = Number(cfg.latestVersionCode || 0);

    const identity = await getNativeAppIdentity();
    let localVer = '';
    let localReleaseId = '';
    try {
      localVer = localStorage.getItem(LOCAL_APK_VERSION_KEY) || '';
      localReleaseId = localStorage.getItem(LOCAL_APK_RELEASE_KEY) || '';
    } catch {}

    const installed = maxSemver(
      CURRENT_APK_VERSION,
      identity.versionName,
      identity.installedApkVersion,
      localVer
    );

    try {
      localStorage.setItem(LOCAL_APK_VERSION_KEY, installed);
      if (identity.installedApkReleaseId) {
        localStorage.setItem(LOCAL_APK_RELEASE_KEY, identity.installedApkReleaseId);
      }
    } catch {}

    // Triple anti-loop guard: exact releaseId, native versionCode, and semver comparison
    if (latestReleaseId && (identity.installedApkReleaseId === latestReleaseId || localReleaseId === latestReleaseId)) {
      return null;
    }
    if (latestVersionCode > 0 && identity.versionCode >= latestVersionCode) {
      return null;
    }
    if (compareSemver(latest, installed) <= 0) {
      return null;
    }

    const apkUrl = cfg.updateUrl.startsWith('http')
      ? cfg.updateUrl
      : `${base}${cfg.updateUrl.startsWith('/') ? '' : '/'}${cfg.updateUrl}`;

    return {
      updateAvailable: true,
      latestVersion: latest,
      releaseId: latestReleaseId || undefined,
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
  onProgress?: (percent: number) => void,
  meta?: { releaseId?: string; version?: string }
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    let listenerHandle: { remove: () => void } | null = null;
    try {
      if (onProgress) {
        listenerHandle = await OtaUpdate.addListener('apkDownloadProgress', (data) => {
          onProgress(data?.percent ?? 0);
        });
      }
      await OtaUpdate.installApk({
        url: apkUrl,
        releaseId: meta?.releaseId || '',
        version: meta?.version || '',
      });
    } finally {
      try {
        listenerHandle?.remove();
      } catch {}
    }
  } else {
    window.open(apkUrl, '_blank');
  }
}
