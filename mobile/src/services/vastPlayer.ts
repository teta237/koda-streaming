import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { AdConfig } from '../types';
import { getBaseApiUrl } from './api';

export interface ParsedVastAd {
  mediaUrl: string;
  mediaType: string;
  title?: string;
  durationSec: number;
  clickThroughUrl?: string;
  impressions: string[];
  clickTrackings: string[];
  trackingEvents: {
    start: string[];
    firstQuartile: string[];
    midpoint: string[];
    thirdQuartile: string[];
    complete: string[];
    skip: string[];
  };
}

const VAST_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

function parseVastDuration(raw?: string | null): number {
  if (!raw) return 15;
  const parts = raw.trim().split(':').map((n) => parseFloat(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return Math.max(5, Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]));
  }
  const num = parseFloat(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 15;
}

function getTexts(parent: Element | Document, selector: string): string[] {
  const out: string[] = [];
  parent.querySelectorAll(selector).forEach((el) => {
    const val = (el.textContent || '').trim();
    if (val && /^https?:\/\//i.test(val)) out.push(val);
  });
  return out;
}

async function fetchVastXmlText(
  url: string,
  timeoutMs = 4500,
  refererUrl = 'https://koda-download.pages.dev/'
): Promise<string | null> {
  const safeRef = /^https?:\/\//i.test(refererUrl) ? refererUrl : 'https://koda-download.pages.dev/';
  const safeOrig = safeRef.replace(/\/+$/, '');
  try {
    if (Capacitor.isNativePlatform()) {
      const resp = await CapacitorHttp.get({
        url,
        headers: {
          'User-Agent': VAST_UA,
          Referer: safeRef,
          Origin: safeOrig,
          Accept: 'application/xml, text/xml, */*;q=0.8',
        },
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
        responseType: 'text',
      });
      if (resp.status >= 200 && resp.status < 300) {
        return typeof resp.data === 'string' ? resp.data : String(resp.data || '');
      }
      return null;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(url, {
        signal: controller?.signal,
        headers: { Accept: 'application/xml, text/xml, */*;q=0.8' },
      });
      if (!resp.ok) return null;
      return await resp.text();
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

async function fetchVastXmlViaProxy(
  url: string,
  timeoutMs = 5000,
  refererUrl = 'https://koda-download.pages.dev/'
): Promise<string | null> {
  try {
    const base = getBaseApiUrl();
    const proxyUrl = `${base}/api/ads/vast-proxy?url=${encodeURIComponent(url)}&referer=${encodeURIComponent(refererUrl)}`;
    if (Capacitor.isNativePlatform()) {
      const resp = await CapacitorHttp.get({
        url: proxyUrl,
        headers: { Accept: 'application/xml, text/xml, */*;q=0.8' },
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
        responseType: 'text',
      });
      if (resp.status >= 200 && resp.status < 300) {
        return typeof resp.data === 'string' ? resp.data : String(resp.data || '');
      }
      return null;
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const resp = await fetch(proxyUrl, { signal: controller?.signal });
      if (!resp.ok) return null;
      return await resp.text();
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

// Instant-load background VAST Prefetch Pool (resolves Pre-Roll / Pause / Banners in 0ms)
const vastPrefetchCache = new Map<string, { ad: ParsedVastAd; expiresAt: number }>();
const vastInflightPrefetch = new Map<string, Promise<ParsedVastAd | null>>();
const VAST_PREFETCH_TTL_MS = 90 * 1000;

export function prefetchVastAd(
  vastTagUrl: string,
  refererUrl = 'https://koda-download.pages.dev/'
): void {
  const clean = String(vastTagUrl || '').trim();
  if (!clean || !/^https?:\/\//i.test(clean)) return;
  const key = `${clean}|${refererUrl}`;
  const existing = vastPrefetchCache.get(key);
  if (existing && existing.expiresAt > Date.now()) return;
  if (vastInflightPrefetch.has(key)) return;
  const p = resolveVastAdUncached(clean, 0, refererUrl)
    .then((ad) => {
      if (ad?.mediaUrl) {
        vastPrefetchCache.set(key, { ad, expiresAt: Date.now() + VAST_PREFETCH_TTL_MS });
      }
      return ad;
    })
    .catch(() => null)
    .finally(() => {
      vastInflightPrefetch.delete(key);
    });
  vastInflightPrefetch.set(key, p);
}

/**
 * Resolves a VAST 2.0 / 3.0 / 4.0 XML tag (HilltopAds, ExoClick, etc.) directly from the device
 * using the instant prefetch pool when available (0ms) and automatically refilling for the next ad.
 */
export async function resolveVastAd(
  vastTagUrl: string,
  depth = 0,
  refererUrl = 'https://koda-download.pages.dev/'
): Promise<ParsedVastAd | null> {
  const cleanUrl = String(vastTagUrl || '').trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl) || depth > 3) return null;
  if (depth === 0) {
    const key = `${cleanUrl}|${refererUrl}`;
    const cached = vastPrefetchCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      vastPrefetchCache.delete(key);
      // Refill pool immediately in the background so the next ad is also instant
      setTimeout(() => prefetchVastAd(cleanUrl, refererUrl), 50);
      return cached.ad;
    }
    const inflight = vastInflightPrefetch.get(key);
    if (inflight) {
      const ad = await inflight;
      if (ad?.mediaUrl) {
        vastPrefetchCache.delete(key);
        setTimeout(() => prefetchVastAd(cleanUrl, refererUrl), 50);
        return ad;
      }
    }
  }
  const resolved = await resolveVastAdUncached(cleanUrl, depth, refererUrl);
  if (depth === 0 && resolved?.mediaUrl) {
    setTimeout(() => prefetchVastAd(cleanUrl, refererUrl), 250);
  }
  return resolved;
}

async function resolveVastAdUncached(
  vastTagUrl: string,
  depth = 0,
  refererUrl = 'https://koda-download.pages.dev/'
): Promise<ParsedVastAd | null> {
  const cleanUrl = String(vastTagUrl || '').trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl) || depth > 3) return null;

  // Replace standard VAST cache-buster macros if present
  const bustedUrl = cleanUrl
    .replace(/\[CACHEBUSTING\]|\{cachebuster\}|\[TIMESTAMP\]|\{timestamp\}/gi, String(Date.now()))
    .replace(/\[RANDOM\]|\{random\}/gi, String(Math.floor(Math.random() * 1e9)));

  let xmlText = await fetchVastXmlText(bustedUrl, 4500, refererUrl);
  const hasRealAd = (xml?: string | null) =>
    Boolean(xml && xml.includes('<VAST') && (xml.includes('<Ad') || xml.includes('<MediaFile') || xml.includes('<Wrapper')));

  if (!hasRealAd(xmlText)) {
    const proxied = await fetchVastXmlViaProxy(bustedUrl, 5000, refererUrl);
    if (hasRealAd(proxied)) {
      xmlText = proxied;
    }
  }
  if (!xmlText || !xmlText.includes('<VAST')) return null;

  // Strip default XML namespaces (e.g. HilltopAds' xmlns="http://www.w3.org/2001/XMLSchema")
  // so Chrome / Android WebView querySelectorAll('MediaFile') matches all tags!
  const cleanXml = xmlText.replace(/\s+xmlns(?::[a-z0-9_-]+)?=["'][^"']*["']/gi, '');

  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(cleanXml, 'text/xml');
    if (doc.querySelector('parsererror')) return null;
  } catch {
    return null;
  }

  const impressions = getTexts(doc, 'Impression');
  const clickTrackings = getTexts(doc, 'ClickTracking');
  const trackingEvents = {
    start: [] as string[],
    firstQuartile: [] as string[],
    midpoint: [] as string[],
    thirdQuartile: [] as string[],
    complete: [] as string[],
    skip: [] as string[],
  };

  doc.querySelectorAll('Tracking').forEach((el) => {
    const ev = (el.getAttribute('event') || '').trim();
    const u = (el.textContent || '').trim();
    if (!u || !/^https?:\/\//i.test(u)) return;
    if (ev in trackingEvents) {
      (trackingEvents as any)[ev].push(u);
    }
  });

  // Follow VAST Wrapper if present
  const wrapperTagUri = doc.querySelector('Wrapper VASTAdTagURI')?.textContent?.trim();
  if (wrapperTagUri && /^https?:\/\//i.test(wrapperTagUri)) {
    const inner = await resolveVastAd(wrapperTagUri, depth + 1);
    if (!inner) return null;
    return {
      ...inner,
      impressions: [...impressions, ...inner.impressions],
      clickTrackings: [...clickTrackings, ...inner.clickTrackings],
      trackingEvents: {
        start: [...trackingEvents.start, ...inner.trackingEvents.start],
        firstQuartile: [...trackingEvents.firstQuartile, ...inner.trackingEvents.firstQuartile],
        midpoint: [...trackingEvents.midpoint, ...inner.trackingEvents.midpoint],
        thirdQuartile: [...trackingEvents.thirdQuartile, ...inner.trackingEvents.thirdQuartile],
        complete: [...trackingEvents.complete, ...inner.trackingEvents.complete],
        skip: [...trackingEvents.skip, ...inner.trackingEvents.skip],
      },
    };
  }

  // Pick fastest-starting playable MediaFile for instant mobile playback (prefer lightweight 360p-480p MP4)
  const candidates: Array<{ url: string; type: string; score: number }> = [];
  doc.querySelectorAll('MediaFile').forEach((mf) => {
    const url = (mf.textContent || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) return;
    const type = (mf.getAttribute('type') || '').toLowerCase();
    const width = parseInt(mf.getAttribute('width') || '0', 10) || 0;
    const bitrate = parseInt(mf.getAttribute('bitrate') || '0', 10) || 0;
    const isMp4 = type.includes('mp4') || /\.mp4(\?|$)/i.test(url);
    const isWebm = type.includes('webm') || /\.webm(\?|$)/i.test(url);
    if (!isMp4 && !isWebm) return;
    let score = isMp4 ? 100 : 50;
    // Prefer lightweight 360p-480p MP4 so Pre-Roll starts playing in < 1 second on mobile
    if (width > 0 && width <= 640) score += 45;
    else if (width > 640 && width <= 854) score += 35;
    else if (width > 854 && width <= 1280) score += 15;
    if (bitrate > 0 && bitrate <= 700) score += 20;
    candidates.push({ url, type: type || (isMp4 ? 'video/mp4' : 'video/webm'), score });
  });

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const chosen = candidates[0];

  const title = doc.querySelector('InLine AdTitle')?.textContent?.trim() || undefined;
  const durationSec = parseVastDuration(doc.querySelector('Linear Duration')?.textContent);
  const clickThroughUrl = doc.querySelector('VideoClicks ClickThrough')?.textContent?.trim() || undefined;

  return {
    mediaUrl: chosen.url,
    mediaType: chosen.type,
    title,
    durationSec,
    clickThroughUrl: clickThroughUrl && /^https?:\/\//i.test(clickThroughUrl) ? clickThroughUrl : undefined,
    impressions,
    clickTrackings,
    trackingEvents,
  };
}

/**
 * Fires VAST impression / quartile / click tracking pixels directly from the client device.
 */
export function fireVastBeacons(urls?: string[]): void {
  if (!Array.isArray(urls) || urls.length === 0) return;
  for (const rawUrl of urls) {
    const url = String(rawUrl || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) continue;
    try {
      if (Capacitor.isNativePlatform()) {
        CapacitorHttp.get({
          url,
          headers: { 'User-Agent': VAST_UA },
          connectTimeout: 4000,
          readTimeout: 4000,
        }).catch(() => {});
      } else {
        const img = new Image();
        img.referrerPolicy = 'no-referrer-when-downgrade';
        img.src = url;
      }
    } catch {}
  }
}

export function canTriggerAdCooldown(key: string, cooldownMinutes: number): boolean {
  if (!cooldownMinutes || cooldownMinutes <= 0) return true;
  try {
    const raw = localStorage.getItem(`koda_ad_cd_${key}`);
    if (!raw) return true;
    const lastTs = parseInt(raw, 10);
    if (!Number.isFinite(lastTs)) return true;
    return Date.now() - lastTs >= cooldownMinutes * 60 * 1000;
  } catch {
    return true;
  }
}

export function markAdTriggered(key: string): void {
  try {
    localStorage.setItem(`koda_ad_cd_${key}`, String(Date.now()));
  } catch {}
}

/**
 * Mainstream-only Monetag SmartLink trigger (strictly NEVER called inside AdultZone 18+).
 * Respects VIP status, global ads switch, and configurable cooldown in minutes.
 */
export function triggerMonetagSmartLinkIfEligible(adConfig?: AdConfig, isVip?: boolean): boolean {
  if (isVip || !adConfig?.enabled) return false;
  const monetag = adConfig.proStrategy?.monetag;
  if (!monetag?.enabled) return false;
  const url = String(monetag.smartLinkUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return false;

  const cooldownMin = Math.max(5, Number(monetag.cooldownMinutes ?? 15));
  if (!canTriggerAdCooldown('monetag_smartlink', cooldownMin)) return false;

  markAdTriggered('monetag_smartlink');
  try {
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  } catch {
    return false;
  }
}
