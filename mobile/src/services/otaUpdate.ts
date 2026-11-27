import { Capacitor, registerPlugin } from '@capacitor/core';
import { getBaseApiUrl } from './api';

interface OtaUpdateNativePlugin {
  getCurrentVersion(): Promise<{ version: string; path: string }>;
  downloadAndApply(options: {
    version: string;
    files: Array<{ path: string; url: string }>;
  }): Promise<{ success: boolean; version: string; path: string }>;
  setOrientation(options: { mode: 'landscape' | 'portrait' }): Promise<void>;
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
