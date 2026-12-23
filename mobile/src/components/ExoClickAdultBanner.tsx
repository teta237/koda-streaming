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
      const parsed = new DOMParser().parseFromString(customHtml, 'text/html');
      parsed.body.childNodes.forEach((node) => {
        if (node.nodeName === 'SCRIPT') {
          const s = document.createElement('script');
          const orig = node as HTMLScriptElement;
          if (orig.src) s.src = orig.src;
          else if (orig.textContent) s.textContent = orig.textContent;
          s.async = true;
          host.appendChild(s);
        } else {
          host.appendChild(node.cloneNode(true));
        }
      });
    }

    return () => {
      host.innerHTML = '';
    };
  }, [isActive, zoneId, customHtml]);

  if (!isActive) return null;

  return (
    <div className={`w-full flex flex-col items-center justify-center my-2.5 ${className}`}>
      <div className="w-full max-w-[340px] min-h-[54px] rounded-xl bg-white/[0.03] border border-rose-500/20 overflow-hidden flex items-center justify-center p-1">
        <div ref={containerRef} className="w-full flex items-center justify-center" />
      </div>
    </div>
  );
};
