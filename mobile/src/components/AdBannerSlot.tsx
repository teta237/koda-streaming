import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { resolveVastAd, fireVastBeacons, ParsedVastAd } from '../services/vastPlayer';

export type BannerSlotId =
  | 'home_banner_1'
  | 'home_banner_2'
  | 'player_under'
  | 'player_similar'
  | 'movies_banner'
  | 'series_banner'
  | 'dramas_banner'
  | 'animes_banner';

export interface BannerSlotConfig {
  id: BannerSlotId;
  enabled: boolean;
  label?: string;
  imageUrl?: string;
  targetUrl?: string;
  htmlCode?: string;
  maxHeightPx?: number;
}

interface AdBannerSlotProps {
  slotId: BannerSlotId;
  adConfig?: any;
  isVip?: boolean;
  className?: string;
}

/**
 * Zone bannière publicitaire horizontale compacte & silencieuse.
 * - Retourne strictement `null` (0px, aucun espace vide) si les pubs globales sont désactivées,
 *   si l'utilisateur est VIP, ou si l'administrateur n'a inséré aucune publicité dans cette zone.
 * - Supporte à la fois une bannière Image + Lien (sponsor direct) et un code HTML/Script/Iframe
 *   de régie publicitaire (HilltopAds, Monetag, Adsterra, ExoClick, etc.).
 */
export const AdBannerSlot: React.FC<AdBannerSlotProps> = ({
  slotId,
  adConfig,
  isVip = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scriptFilled, setScriptFilled] = useState(false);
  const [fallbackVast, setFallbackVast] = useState<ParsedVastAd | null>(null);
  const fallbackImpRef = useRef<string>('');
  const slot: BannerSlotConfig | undefined = adConfig?.bannerSlots?.[slotId];
  const hasSlotImage = Boolean(slot?.enabled && slot?.imageUrl && String(slot.imageUrl).trim());
  const hasSlotHtml = Boolean(slot?.enabled && slot?.htmlCode && String(slot.htmlCode).trim());
  const hilltopVastUrl =
    adConfig?.proStrategy?.hilltopAds?.enabled &&
    adConfig?.proStrategy?.hilltopAds?.bannerEnabled !== false &&
    String(adConfig?.proStrategy?.hilltopAds?.vastTagUrl || '').trim()
      ? String(adConfig.proStrategy.hilltopAds.vastTagUrl).trim()
      : '';

  // Fallback automatique vers HilltopAds MultiTag Banner 300x100 (Mainstream) sur les zones stratégiques
  const hilltopMultiTagHtml =
    adConfig?.proStrategy?.hilltopAds?.enabled &&
    adConfig?.proStrategy?.hilltopAds?.bannerEnabled !== false &&
    String(adConfig?.proStrategy?.hilltopAds?.multiTagBanner300x100Html || '').trim()
      ? String(adConfig.proStrategy.hilltopAds.multiTagBanner300x100Html).trim()
      : '';

  const effectiveHtml = hasSlotHtml ? String(slot?.htmlCode || '') : (!hasSlotImage ? hilltopMultiTagHtml : '');
  const hasImage = hasSlotImage;
  const hasHtml = Boolean(effectiveHtml);
  const shouldRender = Boolean(adConfig?.enabled && !isVip && (hasImage || hasHtml));

  const normalizedHtml = effectiveHtml
    ? effectiveHtml
        .replace(/\\\/\\\/([a-z0-9.-]+\.[a-z]{2,})\\\//gi, 'https:\\/\\/$1\\/')
        .replace(/(["'])\/\/([a-z0-9.-]+\.[a-z]{2,}\/)/gi, '$1https://$2')
    : '';

  // Inject HilltopAds MultiTag <script> directly into the 300x100 DOM container
  // so window.location & document.referrer stay on the real origin (NOT about:srcdoc)
  // and document.currentScript points inside this exact banner box.
  useEffect(() => {
    if (!shouldRender || !hasHtml || !containerRef.current) return;
    const host = containerRef.current;
    host.innerHTML = '';
    setScriptFilled(false);

    const checkFilled = () => {
      const el = host.querySelector('iframe, img, a');
      if (el && (host.offsetHeight >= 40 || (el as HTMLElement).offsetHeight >= 40)) {
        setScriptFilled(true);
      }
    };
    const obs = new MutationObserver(checkFilled);
    obs.observe(host, { childList: true, subtree: true });

    // 0. Detect ExoClick Asynchronous Script (<ins class="..." data-zoneid="..."></ins> + a.magsrv.com/ad-provider.js)
    const exoZoneMatch = normalizedHtml.match(/data-zoneid=["'](\d+)["']/i);
    const exoClassMatch = normalizedHtml.match(/<ins[^>]+class=["']([^"']+)["']/i);
    if (exoZoneMatch?.[1] && /magsrv\.com|exoclick/i.test(normalizedHtml)) {
      const ins = document.createElement('ins');
      ins.className = exoClassMatch?.[1] || 'eas6a97888e10';
      ins.setAttribute('data-zoneid', exoZoneMatch[1]);
      host.appendChild(ins);

      const providerSrc = 'https://a.magsrv.com/ad-provider.js';
      if (!document.querySelector(`script[src="${providerSrc}"]`)) {
        const providerScript = document.createElement('script');
        providerScript.async = true;
        providerScript.type = 'application/javascript';
        providerScript.src = providerSrc;
        document.head.appendChild(providerScript);
      }
      const w = window as any;
      (w.AdProvider = w.AdProvider || []).push({ serve: {} });
      setScriptFilled(true);
    } else {
      // 1. Detect HilltopAds / dynamic JS loader: s.src = "https:\/\/domain.com\/..."
      const dynSrcMatch =
        normalizedHtml.match(/\.src\s*=\s*["'](https?:\\?\/\\?\/[^"']+)["']/i) ||
        normalizedHtml.match(/<script[^>]+src=["'](https?:\/\/[^"']+)["']/i);

      if (dynSrcMatch?.[1]) {
        const cleanSrc = dynSrcMatch[1].replace(/\\\//g, '/');
        const script = document.createElement('script');
        script.src = cleanSrc;
        script.async = true;
        script.referrerPolicy = 'no-referrer-when-downgrade';
        (script as any).settings = {};
        host.appendChild(script);
      } else {
        try {
          const range = document.createRange();
          const fragment = range.createContextualFragment(normalizedHtml);
          host.appendChild(fragment);
          checkFilled();
        } catch {
          host.innerHTML = normalizedHtml;
        }
      }
    }

    // Fallback automatique vers une carte bannière 300x100 VAST si le script renvoie no-fill (len=0)
    const fallbackTimer = setTimeout(() => {
      if (!host.querySelector('img, a, iframe') && hilltopVastUrl) {
        resolveVastAd(hilltopVastUrl, 0, 'https://app.koda-app.site/')
          .then((parsed) => {
            if (!parsed?.mediaUrl) return;
            setFallbackVast(parsed);
            if (fallbackImpRef.current !== parsed.mediaUrl) {
              fallbackImpRef.current = parsed.mediaUrl;
              fireVastBeacons(parsed.impressions);
            }
          })
          .catch(() => {});
      }
    }, 2200);

    return () => {
      clearTimeout(fallbackTimer);
      obs.disconnect();
      host.innerHTML = '';
    };
  }, [shouldRender, hasHtml, normalizedHtml, hilltopVastUrl]);

  if (!shouldRender) {
    return null;
  }

  if (hasHtml && !scriptFilled && fallbackVast?.mediaUrl) {
    return (
      <div className={`w-full px-3 my-2 flex justify-center ${className}`}>
        <div
          onClick={() => {
            fireVastBeacons(fallbackVast.clickTrackings);
            if (fallbackVast.clickThroughUrl) {
              try { window.open(fallbackVast.clickThroughUrl, '_blank', 'noopener,noreferrer'); } catch {}
            }
          }}
          className="relative w-full max-w-[340px] h-[92px] rounded-xl overflow-hidden border border-amber-400/25 bg-black shadow-lg cursor-pointer"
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
          <span className="pointer-events-none absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-white text-black text-[10px] font-black shadow-md flex items-center gap-1">
            <span>Découvrir</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </span>
        </div>
      </div>
    );
  }

  const maxH = hasHtml ? 260 : Math.min(Math.max(Number(slot?.maxHeightPx) || 84, 50), 120);

  return (
    <div className={`w-full px-3 my-2 ${className}`}>
      <div
        className={`relative w-full overflow-hidden rounded-xl flex items-center justify-center ${
          hasHtml ? 'bg-transparent min-h-[1px]' : 'bg-[#0d1322] border border-white/10 shadow-md'
        }`}
        style={{ maxHeight: `${maxH}px` }}
      >
        {!hasHtml && (
          <span className="pointer-events-none absolute top-1 right-1.5 z-10 px-1.5 py-0.5 rounded bg-black/65 text-[8px] font-bold uppercase tracking-wider text-slate-300">
            Sponsorisé
          </span>
        )}

        {hasHtml ? (
          <div
            ref={containerRef}
            className="w-full flex items-center justify-center"
          />
        ) : (
            <a
            href={slot?.targetUrl || '#'}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="block w-full relative group"
            style={{ maxHeight: `${maxH}px` }}
          >
            <img
              src={slot?.imageUrl}
              alt={slot?.label || 'Annonce partenaire'}
              className="w-full object-cover"
              style={{ maxHeight: `${maxH}px` }}
              loading="lazy"
            />
            {slot?.targetUrl && (
              <span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-full bg-black/70 text-white/80 flex items-center justify-center opacity-80 group-hover:opacity-100">
                <ExternalLink className="w-2.5 h-2.5" />
              </span>
            )}
          </a>
        )}
      </div>
    </div>
  );
};
