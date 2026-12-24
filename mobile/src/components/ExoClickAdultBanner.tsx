import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdConfig } from '../types';

interface ExoClickAdultBannerProps {
  adConfig?: AdConfig;
  isVip?: boolean;
  className?: string;
  onFillChange?: (filled: boolean) => void;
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
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slotId = useMemo(() => `ab_${Math.random().toString(36).slice(2, 9)}`, []);
  const [isFilled, setIsFilled] = useState(false);
  const [bannerHeight, setBannerHeight] = useState(100);

  const exo = adConfig?.proStrategy?.exoClickAdult;
  const zoneId = String(exo?.bannerZoneId || '').trim();
  const customHtml = String(exo?.bannerHtml || '').trim();
  const isActive = !isVip && Boolean(adConfig?.enabled) && Boolean(exo?.enabled) && Boolean(zoneId || customHtml);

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
      ins.className = 'eas6a97888e2';
      ins.setAttribute('data-zoneid', zoneId);
      host.appendChild(ins);

      const script = document.createElement('script');
      script.async = true;
      script.type = 'application/javascript';
      script.src = 'https://a.magsrv.com/ad-provider.js';
      script.onload = () => {
        try {
          const w = window as any;
          w.AdProvider = w.AdProvider || [];
          w.AdProvider.push({ serve: {} });
        } catch {}
      };
      host.appendChild(script);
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

  if (!isActive) return null;

  return (
    <div
      className={`w-full flex flex-col items-center justify-center transition-all duration-200 ${
        isFilled ? `my-2.5 opacity-100 ${className}` : 'my-0 h-0 overflow-hidden opacity-0 pointer-events-none'
      }`}
    >
      <div
        className="relative w-full max-w-[320px] rounded-xl bg-white/[0.03] border border-rose-500/20 overflow-hidden flex items-center justify-center"
        style={{ height: isFilled ? `${bannerHeight}px` : '0px' }}
      >
        {isFilled && (
          <span className="pointer-events-none absolute top-0.5 right-1.5 z-10 px-1 py-0.5 rounded bg-black/70 text-[8px] font-bold uppercase tracking-wider text-rose-300">
            Sponsor 18+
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
