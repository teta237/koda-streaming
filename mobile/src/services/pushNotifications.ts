import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { getBaseApiUrl } from './api';
import { CURRENT_APK_VERSION, getNativeAppIdentity, maxSemver } from './otaUpdate';

export interface PushPayload {
  id?: string;
  title?: string;
  body?: string;
  imageUrl?: string;
  actionType?: string;
  targetMediaId?: string;
  targetUrl?: string;
  targetTab?: string;
}

const FCM_TOKEN_STORAGE_KEY = 'koda_fcm_token';
let lastTokenSyncAt = 0;

async function syncPushTokenWithServer(tokenValue: string): Promise<void> {
  const cleanToken = String(tokenValue || '').trim();
  if (!cleanToken) return;
  try {
    localStorage.setItem(FCM_TOKEN_STORAGE_KEY, cleanToken);
  } catch {}

  const delays = [0, 1000, 3000];
  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) {
      await new Promise((r) => setTimeout(r, delays[i]));
    }
    try {
      const base = getBaseApiUrl();
      const id = await getNativeAppIdentity();
      const payload = {
        token: cleanToken,
        appVersion: maxSemver(CURRENT_APK_VERSION, id.versionName),
        versionCode: Number(id.versionCode || 0),
        otaVersion: id.otaVersion || '',
        apkReleaseId: id.installedApkReleaseId || '',
        otaPublishedAt: id.otaPublishedAt || '',
      };

      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.post({
          url: `${base}/api/mobile/register-push-token`,
          headers: { 'Content-Type': 'application/json' },
          data: payload,
          connectTimeout: 8000,
          readTimeout: 8000,
        });
        if (res.status >= 200 && res.status < 300) {
          lastTokenSyncAt = Date.now();
          return;
        }
      } else {
        const res = await fetch(`${base}/api/mobile/register-push-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          lastTokenSyncAt = Date.now();
          return;
        }
      }
    } catch {}
  }
}

/**
 * Registers the native Android/iOS device for Firebase Cloud Messaging (FCM)
 * when running inside Capacitor, and sends the device token to the Back-Office.
 */
export async function initNativePushNotifications(
  onForegroundPush: (payload: PushPayload) => void,
  onNotificationTap: (payload: PushPayload) => void
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  try {
    let permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }
    if (permStatus.receive !== 'granted') {
      return () => {};
    }

    const regListener = await PushNotifications.addListener('registration', async (token) => {
      await syncPushTokenWithServer(token.value);
    });

    const handleVisibilityRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastTokenSyncAt < 60000) return;
      try {
        const cachedToken = localStorage.getItem(FCM_TOKEN_STORAGE_KEY) || '';
        if (cachedToken) {
          syncPushTokenWithServer(cachedToken).catch(() => {});
        }
      } catch {}
    };
    document.addEventListener('visibilitychange', handleVisibilityRefresh);

    const fgListener = await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      const data = (notification.data || {}) as any;
      onForegroundPush({
        id: data.pushId || String(Date.now()),
        title: notification.title || data.title || 'Koda',
        body: notification.body || data.body || '',
        imageUrl: data.imageUrl || '',
        actionType: data.actionType || 'none',
        targetMediaId: data.targetMediaId || '',
        targetUrl: data.targetUrl || '',
        targetTab: data.targetTab || ''
      });
    });

    const tapListener = await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const data = (action.notification?.data || {}) as any;
      onNotificationTap({
        id: data.pushId || String(Date.now()),
        title: action.notification?.title || data.title || 'Koda',
        body: action.notification?.body || data.body || '',
        imageUrl: data.imageUrl || '',
        actionType: data.actionType || 'none',
        targetMediaId: data.targetMediaId || '',
        targetUrl: data.targetUrl || '',
        targetTab: data.targetTab || ''
      });
    });

    await PushNotifications.register();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityRefresh);
      regListener.remove();
      fgListener.remove();
      tapListener.remove();
    };
  } catch (err) {
    console.warn('[PushNotifications] Native init skipped:', err);
    return () => {};
  }
}
