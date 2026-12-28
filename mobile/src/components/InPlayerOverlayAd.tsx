import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Megaphone, X } from 'lucide-react';
import { AdConfig } from '../types';

interface InPlayerOverlayAdProps {
  mediaKey: string;
  isAdult?: boolean;
  isVip?: boolean;
  adConfig?: AdConfig;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  isAdActive: boolean;
  showControls: boolean;
  onOpenVip?: () => void;
}

function extractScriptSrc(rawHtml?: string): string {
  const s = String(rawHtml || '').trim();
  if (!s) return '';
  const m1 = s.match(/s\.src\s*=\s*["']([^"']+)["']/i);
  if (m1?.[1]) {
    const cleaned = m1[1].replace(/\\\//g, '/').trim();
    return cleaned.startsWith('//') ? `https:${cleaned}` : cleaned;
  }
  const m2 = s.match(/src=["']([^"']+)["']/i);
  if (m2?.[1]) {
    const cleaned = m2[1].replace(/\\\//g, '/').trim();
    return cleaned.startsWith('//') ? `https:${cleaned}` : cleaned;
  }
  if (/^https?:\/\//i.test(s)) return s;
  return '';
}

export const InPlayerOverlayAd: React.FC<InPlayerOverlayAdProps> = ({
  mediaKey,
  isAdult = false,
  isVip = false,
  adConfig,
  currentTime,
  duration,
  isPlaying,
  isAdActive,
  showControls,
  onOpenVip,
}) => {
  const [activeSlot, setActiveSlot] = useState<'top' | 'bottom' | null>(null);
  const [closeCountdown, setCloseCountdown] = useState<number>(5);
  const firedMilestonesRef = useRef<Set<number>>(new Set());
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topCfg = adConfig?.topOverlay;
  const bottomCfg = adConfig?.bottomOverlay;

  const topRawHtml = useMemo(() => {
    const custom = isAdult ? topCfg?.adultScriptHtml || topCfg?.scriptHtml : topCfg?.scriptHtml;
    const fallbackNet = isAdult
      ? adConfig?.proStrategy?.exoClickAdult?.bannerHtml
      : adConfig?.proStrategy?.hilltopAds?.multiTagBanner300x100Html;
    return String(custom || (topCfg?.useNetworkScript ? fallbackNet : '') || '').trim();
  }, [isAdult, topCfg, adConfig]);

  const bottomRawHtml = useMemo(() => {
    const custom = isAdult ? bottomCfg?.adultScriptHtml || bottomCfg?.scriptHtml : bottomCfg?.scriptHtml;
    const fallbackNet = isAdult
      ? adConfig?.proStrategy?.exoClickAdult?.bannerHtml
      : adConfig?.proStrategy?.hilltopAds?.multiTagBanner300x100Html;
    return String(custom || (bottomCfg?.useNetworkScript ? fallbackNet : '') || '').trim();
  }, [isAdult, bottomCfg, adConfig]);

  const topScriptSrc = useMemo(() => extractScriptSrc(topRawHtml), [topRawHtml]);
  const bottomScriptSrc = useMemo(() => extractScriptSrc(bottomRawHtml), [bottomRawHtml]);

  const canUseTop = Boolean(
    !isVip &&
      adConfig?.enabled &&
      topCfg?.enabled &&
      (!isAdult || topCfg.enableInAdult !== false) &&
      (topCfg.text || topCfg.imageUrl || topScriptSrc)
  );

  const canUseBottom = Boolean(
    !isVip &&
      adConfig?.enabled &&
      bottomCfg?.enabled &&
      (!isAdult || bottomCfg.enableInAdult !== false) &&
      (bottomCfg.text || bottomCfg.imageUrl || bottomScriptSrc)
  );

  // Reset milestones whenever the video changes
  useEffect(() => {
    firedMilestonesRef.current = new Set();
    setActiveSlot(null);
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, [mediaKey]);

  const triggerOverlay = (preferredSlot: 'top' | 'bottom') => {
    const chosen: 'top' | 'bottom' | null =
      preferredSlot === 'top'
        ? canUseTop
          ? 'top'
          : canUseBottom
            ? 'bottom'
            : null
        : canUseBottom
          ? 'bottom'
          : canUseTop
            ? 'top'
            : null;
    if (!chosen) return;

    const cfg = chosen === 'top' ? topCfg : bottomCfg;
    const displaySec = Math.max(8, Math.min(35, Number(cfg?.durationSeconds ?? 20)));
    const closeDelay = Math.max(0, Math.min(10, Number(cfg?.closeDelaySeconds ?? 5)));

    setActiveSlot(chosen);
    setCloseCountdown(closeDelay);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setActiveSlot(null);
    }, displaySec * 1000);
  };

  // Trigger exactly 3 times per video (20%, 50%, 80% of playback)
  useEffect(() => {
    if ((!canUseTop && !canUseBottom) || !isPlaying || isAdActive || activeSlot) return;
    if (!duration || duration < 25) return;
    const progress = currentTime / duration;

    const milestones: Array<{ pct: number; idx: number; slot: 'top' | 'bottom' }> = [
      { pct: 0.2, idx: 1, slot: 'top' },
      { pct: 0.5, idx: 2, slot: 'bottom' },
      { pct: 0.8, idx: 3, slot: canUseTop && canUseBottom ? 'top' : canUseBottom ? 'bottom' : 'top' },
    ];

    for (const m of milestones) {
      if (progress >= m.pct && progress < m.pct + 0.08 && !firedMilestonesRef.current.has(m.idx)) {
        firedMilestonesRef.current.add(m.idx);
        triggerOverlay(m.slot);
        break;
      }
    }
  }, [currentTime, duration, isPlaying, isAdActive, activeSlot, canUseTop, canUseBottom]);

  // 5-second close button countdown
  useEffect(() => {
    if (!activeSlot || closeCountdown <= 0) return;
    const t = setTimeout(() => setCloseCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [activeSlot, closeCountdown]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!activeSlot || isVip || isAdActive) return null;

  const isTop = activeSlot === 'top';
  const cfg = isTop ? topCfg : bottomCfg;
  const scriptSrc = isTop ? topScriptSrc : bottomScriptSrc;
  const rawHtml = isTop ? topRawHtml : bottomRawHtml;
  const isExoClickTag = /magsrv\.com|data-zoneid=/i.test(rawHtml);
  const iframeHost = isAdult ? 'https://koda-app.site' : 'https://app.koda-app.site';
  const rawText = String(cfg?.text || '').replace(/MovieBox/gi, 'Koda').trim();

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (closeCountdown > 0) return;
    setActiveSlot(null);
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`absolute left-1/2 -translate-x-1/2 z-[62] pointer-events-auto transition-all duration-300 ${
        isTop
          ? `w-[94%] max-w-[440px] ${showControls ? 'top-12' : 'top-2.5'}`
          : `w-[96%] max-w-[480px] ${showControls ? 'bottom-16' : 'bottom-3'}`
      }`}
    >
      <div className="relative rounded-xl bg-black/90 border border-white/15 shadow-2xl backdrop-blur-md overflow-hidden">
        {/* Top micro-bar: AD label + PRO conversion link + 5s -> X close button at far right */}
        <div className="flex items-center justify-between px-2.5 py-1 bg-white/[0.04] border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.2 rounded bg-white/10 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
              AD
            </span>
            {onOpenVip && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenVip();
                }}
                className="inline-flex items-center gap-1 text-[9.5px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                <Crown className="w-2.5 h-2.5" />
                <span>Sans pub • PRO</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={closeCountdown > 0}
            className={`min-w-[22px] h-[20px] px-1.5 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
              closeCountdown > 0
                ? 'bg-white/10 text-zinc-400 cursor-default'
                : 'bg-white/20 hover:bg-white/35 text-white cursor-pointer'
            }`}
            aria-label="Fermer la publicité"
          >
            {closeCountdown > 0 ? `${closeCountdown}s` : <X className="w-3 h-3" />}
          </button>
        </div>

        {/* Content: Either ExoClick HTML srcDoc, Script HTML/JS iframe, OR Image + Text + Link */}
        {isExoClickTag ? (
          <div className="w-full h-[100px] bg-black/60 flex items-center justify-center overflow-hidden">
            <iframe
              srcDoc={`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;display:flex;align-items:center;justify-content:center;background:transparent;overflow:hidden;">${rawHtml}</body></html>`}
              title="Publicité lecteur"
              className="w-full h-[100px] border-0"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            />
          </div>
        ) : scriptSrc ? (
          <div className="w-full h-[68px] bg-black/60 flex items-center justify-center overflow-hidden">
            <iframe
              src={`${iframeHost}/ad-slot.html?src=${encodeURIComponent(scriptSrc)}&id=${encodeURIComponent(`inplayer_${activeSlot}_${mediaKey}`)}`}
              title="Publicité lecteur"
              className="w-full h-[68px] border-0"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            />
          </div>
        ) : (
          <a
            href={cfg?.targetUrl || '#'}
            target={cfg?.targetUrl ? '_blank' : undefined}
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              if (!cfg?.targetUrl) {
                e.preventDefault();
                onOpenVip?.();
              }
            }}
            className={`flex items-center gap-2.5 px-2.5 ${isTop ? 'py-2' : 'py-2.5'} hover:bg-white/5 transition-colors`}
          >
            {cfg?.imageUrl ? (
              <img
                src={cfg.imageUrl}
                alt="Annonce"
                className={`${isTop ? 'w-11 h-11' : 'w-14 h-11'} rounded-lg object-cover shrink-0 border border-white/15`}
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-bold text-white leading-snug line-clamp-2">
                {rawText || 'Découvrez Koda PRO sans aucune publicité'}
              </p>
            </div>
            {cfg?.linkText && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-black text-[10px] font-black shrink-0 whitespace-nowrap">
                {cfg.linkText}
              </span>
            )}
          </a>
        )}
      </div>
    </div>
  );
};
