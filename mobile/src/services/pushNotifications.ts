import { Capacitor } from '@capacitor/core';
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

    try {
      await PushNotifications.createChannel({
        id: 'koda_high_priority',
        name: 'Alertes Koda',
        description: 'Notifications haute priorité Koda',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
      });
    } catch {}

    const regListener = await PushNotifications.addListener('registration', async (token) => {
      try {
        const base = getBaseApiUrl();
        const id = await getNativeAppIdentity();
        await fetch(`${base}/api/mobile/register-push-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: token.value,
            appVersion: maxSemver(CURRENT_APK_VERSION, id.versionName),
            otaVersion: id.otaVersion || '',
            apkReleaseId: id.installedApkReleaseId || '',
            otaPublishedAt: id.otaPublishedAt || '',
          })
        });
      } catch {}
    });

    const fgListener = await PushNotifications.addListener('pushNotificationReceived', (notification) => {
      const data = (notification.data || {}) as any;
      onForegroundPush({
        id: data.pushId || String(Date.now()),
        title: notification.title || 'Koda',
        body: notification.body || '',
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
        title: action.notification?.title || 'Koda',
        body: action.notification?.body || '',
        imageUrl: data.imageUrl || '',
        actionType: data.actionType || 'none',
        targetMediaId: data.targetMediaId || '',
        targetUrl: data.targetUrl || '',
        targetTab: data.targetTab || ''
      });
    });

    await PushNotifications.register();

    return () => {
      regListener.remove();
      fgListener.remove();
      tapListener.remove();
    };
  } catch (err) {
    console.warn('[PushNotifications] Native init skipped:', err);
    return () => {};
  }
}
