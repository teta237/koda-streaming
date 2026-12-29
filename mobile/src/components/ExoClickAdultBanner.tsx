import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdConfig } from '../types';
import { resolveVastAd, fireVastBeacons, ParsedVastAd } from '../services/vastPlayer';

interface ExoClickAdultBannerProps {
  adConfig?: AdConfig;
  isVip?: boolean;
  className?: string;
  onFillChange?: (filled: boolean) => void;
  enableVastFallback?: boolean;
  zoneIdOverride?: string;
}

/**
 * Dedicated HilltopAds 18+ / ExoClick 18+ Banner Slot — strictly isolated to AdultZone screens.
 * Runs HilltopAds MultiTag scripts inside a verified https://koda-adult.pages.dev/ad-slot.html iframe
 * so HilltopAds sees the verified 18+ domain, and stays 0px (completely hidden) if no ad is filled!
 */
export const ExoClickAdultBanner: React.FC<ExoClickAdultBannerProps> = ({
  adConfig,
  isVip = false,
  className = '',
  onFillChange,
  enableVastFallback = true,
  zoneIdOverride,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slotId = useMemo(() => `ab_${Math.random().toString(36).slice(2, 9)}`, []);
  const [isFilled, setIsFilled] = useState(false);
  const [bannerHeight, setBannerHeight] = useState(100);
  const [fallbackVast, setFallbackVast] = useState<ParsedVastAd | null>(null);
  const fallbackImpRef = useRef<string>('');

  const exo = adConfig?.proStrategy?.exoClickAdult;
  const zoneId = String(zoneIdOverride || exo?.bannerZoneId || '').trim();
  const customHtml = String(exo?.bannerHtml || '').trim();
  const vastUrl = String(exo?.vastTagUrl || '').trim();
  const isActive = !isVip && Boolean(adConfig?.enabled) && Boolean(exo?.enabled) && Boolean(zoneId || customHtml || (enableVastFallback && vastUrl));

  const extractedScriptSrc = useMemo(() => {
    if (!customHtml) return '';
    const normalized = customHtml
      .replace(/\\\/\\\/([a-z0-9.-]+\.[a-z]{2,})\\\//gi, 'https:\\/\\/$1\\/')
      .replace(/(["'])\/\/([a-z0-9.-]+\.[a-z]{2,}\/)/gi, '$1https://$2');
    const m =
      normalized.match(/\.src\s*=\s*["'](https?:\\?\/\\?\/[^"']+)["']/i) ||
      normalized.match(/<script[^>]+src=["'](https?:\/\/[^"']+)["']/i);
    return m?.[1] ? m[1].replace(/\\\//g, '/') : '';
  }, [customHtml]);

  const useVerifiedIframe = isActive && !zoneId && Boolean(extractedScriptSrc);

  // Listen for postMessage from https://koda-adult.pages.dev/ad-slot.html when ad actually renders
  useEffect(() => {
    if (!useVerifiedIframe) return;
    setIsFilled(false);
    onFillChange?.(false);
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data;
      if (d && d.type === 'koda-adult-banner-ready' && d.id === slotId) {
        setIsFilled(true);
        if (typeof d.height === 'number' && d.height >= 50) {
          setBannerHeight(Math.min(120, Math.round(d.height)));
        }
        onFillChange?.(true);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [useVerifiedIframe, slotId]);

  // Direct ExoClick zoneId or raw HTML fallback (non-HilltopAds)
  useEffect(() => {
    if (!isActive || useVerifiedIframe || !containerRef.current) return;
    const host = containerRef.current;
    host.innerHTML = '';
    setIsFilled(false);

    const checkFilled = () => {
      const hasVisual = Boolean(host.querySelector('iframe, img, a'));
      if (hasVisual && host.offsetHeight >= 40) {
        setIsFilled(true);
        onFillChange?.(true);
      }
    };
    const obs = new MutationObserver(checkFilled);
    obs.observe(host, { childList: true, subtree: true });

    if (zoneId && /^\d+$/.test(zoneId)) {
      const ins = document.createElement('ins');
      ins.className = 'eas6a97888e10';
      ins.setAttribute('data-zoneid', zoneId);
      host.appendChild(ins);

      const pushServe = () => {
        try {
          const w = window as any;
          w.AdProvider = w.AdProvider || [];
          w.AdProvider.push({ serve: {} });
        } catch {}
      };

      const existingScript = document.querySelector('script[src*="a.magsrv.com/ad-provider.js"]');
      if (!existingScript) {
        const script = document.createElement('script');
        script.async = true;
        script.type = 'application/javascript';
        script.src = 'https://a.magsrv.com/ad-provider.js';
        script.onload = pushServe;
        document.head.appendChild(script);
      }
      pushServe();
    } else if (customHtml) {
      try {
        const range = document.createRange();
        const fragment = range.createContextualFragment(customHtml);
        host.appendChild(fragment);
        checkFilled();
      } catch {
        host.innerHTML = customHtml;
      }
    }

    return () => {
      obs.disconnect();
      host.innerHTML = '';
    };
  }, [isActive, useVerifiedIframe, zoneId, customHtml]);

  // Si le script MultiTag 300x100 HilltopAds renvoie no-fill (len=0 sur l'IP actuelle),
  // bascule automatiquement après 2s sur une carte bannière 300x100 alimentée par le tag VAST 18+ HilltopAds !
  useEffect(() => {
    if (!isActive || isFilled || !enableVastFallback || !vastUrl) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      resolveVastAd(vastUrl, 0, 'https://koda-adult.pages.dev/')
        .then((parsed) => {
          if (cancelled || !parsed?.mediaUrl) return;
          setFallbackVast(parsed);
          if (fallbackImpRef.current !== parsed.mediaUrl) {
            fallbackImpRef.current = parsed.mediaUrl;
            fireVastBeacons(parsed.impressions);
          }
          onFillChange?.(true);
        })
        .catch(() => {});
    }, 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isActive, isFilled, enableVastFallback, vastUrl]);

  if (!isActive) return null;

  if (!isFilled && fallbackVast?.mediaUrl) {
    return (
      <div className={`w-full flex flex-col items-center justify-center my-2.5 ${className}`}>
        <div
          onClick={() => {
            fireVastBeacons(fallbackVast.clickTrackings);
            if (fallbackVast.clickThroughUrl) {
              try { window.open(fallbackVast.clickThroughUrl, '_blank', 'noopener,noreferrer'); } catch {}
            }
          }}
          className="relative w-full max-w-[320px] h-[100px] rounded-xl overflow-hidden border border-rose-500/30 bg-black shadow-lg cursor-pointer"
        >
          <video
            src={fallbackVast.mediaUrl}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-transparent to-black/65 pointer-events-none" />
          <span className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white/90 text-[8px] font-bold uppercase tracking-wider">
            AD
          </span>
          <span className="pointer-events-none absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-rose-500 text-white text-[10px] font-black shadow-md">
            Découvrir ↗
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        isFilled
          ? `w-full flex flex-col items-center justify-center my-2.5 opacity-100 transition-opacity duration-200 ${className}`
          : 'fixed -left-[9999px] top-0 w-[300px] h-[100px] opacity-0 pointer-events-none overflow-hidden'
      }
    >
      <div
        className="relative w-[300px] max-w-full rounded-xl bg-white/[0.03] border border-rose-500/20 overflow-hidden flex items-center justify-center"
        style={{ height: `${bannerHeight}px` }}
      >
        {isFilled && (
          <span className="pointer-events-none absolute top-1 left-1.5 z-10 px-1 py-0.5 rounded bg-black/75 text-[8px] font-bold uppercase tracking-wider text-white/90">
            AD
          </span>
        )}
        {useVerifiedIframe ? (
          <iframe
            src={`https://koda-adult.pages.dev/ad-slot.html?src=${encodeURIComponent(extractedScriptSrc)}&id=${encodeURIComponent(slotId)}`}
            title="Sponsor 18+"
            scrolling="no"
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
            className="w-full h-full border-0 bg-transparent"
          />
        ) : (
          <div ref={containerRef} className="w-full h-full flex items-center justify-center overflow-hidden" />
        )}
      </div>
    </div>
  );
};
