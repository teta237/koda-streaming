import { getBaseApiUrl } from './api';

// Tracking d'usage minimal et fire-and-forget (échecs silencieux par design).
export function trackEvent(eventType: string, payload?: { mediaId?: string; title?: string }): void {
  try {
    const base = getBaseApiUrl();
    let deviceId = '';
    let userId: string | undefined;
    try {
      deviceId = localStorage.getItem('koda_device_id') || localStorage.getItem('koda_adult_device_id') || '';
      const u = JSON.parse(localStorage.getItem('koda_auth_user') || 'null');
      if (u?.id) userId = String(u.id);
    } catch {}
    fetch(`${base}/api/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ eventType, mediaId: payload?.mediaId, title: payload?.title, deviceId: deviceId || undefined, userId }),
    }).catch(() => {});
    // Alimente aussi l'ancien compteur /api/analytics/view (Top films du Pilotage Mobile)
    if (eventType === 'play' && payload?.mediaId) {
      fetch(`${base}/api/analytics/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ mediaId: payload.mediaId, mediaTitle: payload.title, deviceId: deviceId || undefined, platform: 'android' }),
      }).catch(() => {});
    }
  } catch {}
}
