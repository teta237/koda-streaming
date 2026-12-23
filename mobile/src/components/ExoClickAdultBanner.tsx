import React, { useEffect, useRef } from 'react';
import { AdConfig } from '../types';

interface ExoClickAdultBannerProps {
  adConfig?: AdConfig;
  isVip?: boolean;
  className?: string;
}

/**
 * Dedicated ExoClick 18+ Banner Slot — strictly isolated to AdultZone screens.
 * Renders NOTHING (0px) if VIP, if global ads are disabled, or if ExoClick banner is empty/disabled.
 */
export const ExoClickAdultBanner: React.FC<ExoClickAdultBannerProps> = ({
  adConfig,
  isVip = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const exo = adConfig?.proStrategy?.exoClickAdult;
  const zoneId = String(exo?.bannerZoneId || '').trim();
  const customHtml = String(exo?.bannerHtml || '').trim();
  const isActive = !isVip && Boolean(adConfig?.enabled) && Boolean(exo?.enabled) && Boolean(zoneId || customHtml);

  useEffect(() => {
    if (!isActive || !containerRef.current) return;
    const host = containerRef.current;
    host.innerHTML = '';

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
      const normalizedHtml = customHtml
        .replace(/\\\/\\\/([a-z0-9.-]+\.[a-z]{2,})\\\//gi, 'https:\\/\\/$1\\/')
        .replace(/(["'])\/\/([a-z0-9.-]+\.[a-z]{2,}\/)/gi, '$1https://$2');
      const dynSrcMatch =
        normalizedHtml.match(/\.src\s*=\s*["'](https?:\\?\/\\?\/[^"']+)["']/i) ||
        normalizedHtml.match(/<script[^>]+src=["'](https?:\/\/[^"']+)["']/i);
      if (dynSrcMatch?.[1]) {
        const script = document.createElement('script');
        script.src = dynSrcMatch[1].replace(/\\\//g, '/');
        script.async = true;
        script.referrerPolicy = 'no-referrer-when-downgrade';
        (script as any).settings = {};
        host.appendChild(script);
      } else {
        try {
          const range = document.createRange();
          const fragment = range.createContextualFragment(normalizedHtml);
          host.appendChild(fragment);
        } catch {
          host.innerHTML = normalizedHtml;
        }
      }
    }

    return () => {
      host.innerHTML = '';
    };
  }, [isActive, zoneId, customHtml]);

  if (!isActive) return null;

  return (
    <div className={`w-full flex flex-col items-center justify-center my-2.5 ${className}`}>
      <div className="relative w-full max-w-[320px] min-h-[100px] max-h-[114px] rounded-xl bg-white/[0.03] border border-rose-500/20 overflow-hidden flex items-center justify-center p-1">
        <span className="pointer-events-none absolute top-0.5 right-1.5 z-10 px-1 py-0.5 rounded bg-black/70 text-[8px] font-bold uppercase tracking-wider text-rose-300">
          Sponsor 18+
        </span>
        <div ref={containerRef} className="w-full min-h-[100px] flex items-center justify-center overflow-hidden" />
      </div>
    </div>
  );
};
