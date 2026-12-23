import React, { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';

export type BannerSlotId =
  | 'home_banner_1'
  | 'home_banner_2'
  | 'player_under'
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
  const slot: BannerSlotConfig | undefined = adConfig?.bannerSlots?.[slotId];
  const hasSlotImage = Boolean(slot?.enabled && slot?.imageUrl && String(slot.imageUrl).trim());
  const hasSlotHtml = Boolean(slot?.enabled && slot?.htmlCode && String(slot.htmlCode).trim());

  // Fallback automatique vers HilltopAds MultiTag Banner 300x100 (Mainstream) sur les zones stratégiques
  const hilltopMultiTagHtml =
    slotId !== 'home_banner_2' &&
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
      } catch {
        host.innerHTML = normalizedHtml;
      }
    }

    return () => {
      host.innerHTML = '';
    };
  }, [shouldRender, hasHtml, normalizedHtml]);

  if (!shouldRender) {
    return null;
  }

  const maxH = Math.min(Math.max(Number(slot?.maxHeightPx) || (hasHtml ? 112 : 84), 50), 120);

  return (
    <div className={`w-full px-3 my-2 ${className}`}>
      <div
        className={`relative w-full overflow-hidden rounded-xl flex items-center justify-center ${
          hasHtml ? 'bg-transparent' : 'bg-[#0d1322] border border-white/10 shadow-md'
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
            className="w-full flex items-center justify-center overflow-hidden"
            style={{ maxHeight: `${maxH}px` }}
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
