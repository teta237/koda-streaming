import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ExternalLink, SkipForward } from 'lucide-react';
import { ParsedVastAd, resolveVastAd, fireVastBeacons } from '../services/vastPlayer';

interface VastPreRollOverlayProps {
  vastTagUrl: string;
  fallbackVastTagUrl?: string;
  fallbackBannerZoneId?: string;
  fallbackBannerSize?: '300x100' | '300x250';
  refererUrl?: string;
  skipDelaySeconds?: number;
  badgeLabel?: string;
  onFinish: () => void;
}

export const VastPreRollOverlay: React.FC<VastPreRollOverlayProps> = ({
  vastTagUrl,
  fallbackVastTagUrl,
  fallbackBannerZoneId,
  fallbackBannerSize = '300x100',
  refererUrl,
  skipDelaySeconds = 5,
  badgeLabel = 'Publicité',
  onFinish,
}) => {
  const safeSkipDelay = Math.min(5, Math.max(1, Number(skipDelaySeconds) || 5));
  const [ad, setAd] = useState<ParsedVastAd | null>(null);
  const [bannerFallbackActive, setBannerFallbackActive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasPlaybackStarted, setHasPlaybackStarted] = useState(false);
  const [countdown, setCountdown] = useState(safeSkipDelay);
  const [isMuted, setIsMuted] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bannerHostRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);
  const firedRef = useRef({
    impression: false,
    start: false,
    q1: false,
    q2: false,
    q3: false,
    complete: false,
  });

  const finishOnce = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  };

  const triggerNoFillFallbackOrFinish = () => {
    if (finishedRef.current) return;
    if (fallbackBannerZoneId) {
      setIsLoading(false);
      setBannerFallbackActive(true);
      setHasPlaybackStarted(true);
      setCountdown(safeSkipDelay);
      return;
    }
    finishOnce();
  };

  // Resolve VAST XML tag directly on device; fallback to ExoClick 300x250 banner in Africa/No-Fill if configured
  useEffect(() => {
    let cancelled = false;
    const hardTimeout = setTimeout(() => {
      if (!cancelled && !ad) {
        triggerNoFillFallbackOrFinish();
      }
    }, fallbackBannerZoneId ? 6500 : 12000);

    (async () => {
      try {
        let parsed = await resolveVastAd(vastTagUrl, 0, refererUrl);
        if ((!parsed || !parsed.mediaUrl) && fallbackVastTagUrl && fallbackVastTagUrl !== vastTagUrl) {
          parsed = await resolveVastAd(fallbackVastTagUrl, 0, refererUrl);
        }
        if (cancelled) return;
        clearTimeout(hardTimeout);
        if (!parsed?.mediaUrl) {
          triggerNoFillFallbackOrFinish();
          return;
        }
        setAd(parsed);
        setIsLoading(false);
      } catch {
        if (!cancelled) {
          clearTimeout(hardTimeout);
          triggerNoFillFallbackOrFinish();
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(hardTimeout);
    };
  }, [vastTagUrl]);

  // Africa / No-Fill 300x250 ExoClick Banner fallback with 5s skip countdown
  useEffect(() => {
    if (!bannerFallbackActive || !fallbackBannerZoneId) return;
    const host = bannerHostRef.current;
    if (host) {
      host.innerHTML = '';
      const ins = document.createElement('ins');
      ins.className = 'eas6a97888e10';
      ins.setAttribute('data-zoneid', fallbackBannerZoneId);
      host.appendChild(ins);
      if (!document.querySelector('script[src*="a.magsrv.com/ad-provider.js"]')) {
        const sc = document.createElement('script');
        sc.async = true;
        sc.type = 'application/javascript';
        sc.src = 'https://a.magsrv.com/ad-provider.js';
        document.head.appendChild(sc);
      }
      try {
        ((window as any).AdProvider = (window as any).AdProvider || []).push({ serve: {} });
      } catch {}
    }
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [bannerFallbackActive, fallbackBannerZoneId]);

  // Ensure playback starts immediately & reliably (muted fallback if WebView blocks unmuted autoplay)
  // Plus safety watchdog if MP4 fails to start playing within 9s so user is never stuck
  useEffect(() => {
    if (!ad || isLoading || !videoRef.current) return;
    setHasPlaybackStarted(false);
    setCountdown(safeSkipDelay);
    const v = videoRef.current;
    v.play().catch((err) => {
      if (err?.name === 'NotAllowedError') {
        v.muted = true;
        setIsMuted(true);
        v.play().catch(() => {});
      }
    });
    const stallGuard = setTimeout(() => {
      if (videoRef.current && videoRef.current.currentTime < 0.1) {
        finishOnce();
      }
    }, 9000);
    return () => clearTimeout(stallGuard);
  }, [ad, isLoading, safeSkipDelay]);

  const handlePlay = () => {
    if (!ad) return;
    if (!firedRef.current.impression) {
      firedRef.current.impression = true;
      fireVastBeacons(ad.impressions);
    }
    if (!firedRef.current.start) {
      firedRef.current.start = true;
      fireVastBeacons(ad.trackingEvents.start);
    }
  };

  const handleTimeUpdate = () => {
    if (!ad || !videoRef.current) return;
    const v = videoRef.current;
    const cur = v.currentTime || 0;
    if (cur > 0.05) {
      if (!hasPlaybackStarted) setHasPlaybackStarted(true);
      const remaining = Math.max(0, Math.ceil(safeSkipDelay - cur));
      setCountdown(remaining);
    }
    const dur = v.duration || ad.durationSec || 15;
    if (!Number.isFinite(dur) || dur <= 0) return;
    const pct = cur / dur;
    if (!firedRef.current.q1 && pct >= 0.25) {
      firedRef.current.q1 = true;
      fireVastBeacons(ad.trackingEvents.firstQuartile);
    }
    if (!firedRef.current.q2 && pct >= 0.5) {
      firedRef.current.q2 = true;
      fireVastBeacons(ad.trackingEvents.midpoint);
    }
    if (!firedRef.current.q3 && pct >= 0.75) {
      firedRef.current.q3 = true;
      fireVastBeacons(ad.trackingEvents.thirdQuartile);
    }
  };

  const handleEnded = () => {
    if (ad && !firedRef.current.complete) {
      firedRef.current.complete = true;
      fireVastBeacons(ad.trackingEvents.complete);
    }
    finishOnce();
  };

  const handleSkip = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (countdown > 0) return;
    if (ad) fireVastBeacons(ad.trackingEvents.skip);
    finishOnce();
  };

  const handleClickThrough = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!ad?.clickThroughUrl) return;
    fireVastBeacons(ad.clickTrackings);
    try {
      window.open(ad.clickThroughUrl, '_blank', 'noopener,noreferrer');
    } catch {}
  };

  // Secours Bannière ExoClick (300x100 compact dans le lecteur 16:9 ou 300x250 plein écran)
  if (bannerFallbackActive && fallbackBannerZoneId) {
    const isCompact = fallbackBannerSize === '300x100';
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-2 select-none overflow-hidden"
      >
        <div
          className={`w-[96%] max-h-[96%] rounded-xl bg-[#131826] border border-white/15 flex flex-col items-center shadow-2xl overflow-hidden ${
            isCompact ? 'max-w-[324px] p-2.5 gap-2' : 'max-w-[330px] p-3.5 gap-3'
          }`}
        >
          <div className="w-full flex items-center justify-between gap-2 shrink-0">
            <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[9px] font-black uppercase tracking-wider">
              {badgeLabel}
            </span>
            <button
              type="button"
              disabled={countdown > 0}
              onClick={handleSkip}
              className={`px-3 py-1 rounded-full text-[11px] font-black flex items-center gap-1 transition-all shrink-0 ${
                countdown > 0
                  ? 'bg-white/15 text-white/90 cursor-default'
                  : 'bg-white text-black hover:bg-slate-100 active:scale-95 cursor-pointer shadow'
              }`}
            >
              {countdown > 0 ? (
                <span>Ignorer dans {countdown}s</span>
              ) : (
                <>
                  <span>Fermer</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
          <div
            className={`w-[300px] max-w-full rounded-lg bg-black/70 border border-white/10 flex items-center justify-center overflow-hidden ${
              isCompact ? 'h-[100px] min-h-[100px]' : 'h-[250px] min-h-[250px]'
            }`}
          >
            <div
              ref={bannerHostRef}
              className={`w-[300px] max-w-full flex items-center justify-center overflow-hidden ${
                isCompact ? 'h-[100px]' : 'h-[250px]'
              }`}
            />
          </div>
        </div>
      </div>
    );
  }

  // Ne rien afficher pendant la résolution VAST (pas d'écran "Chargement de la publicité...")
  if (isLoading || !ad) return null;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute inset-0 z-50 bg-black flex items-center justify-center"
    >
      <video
        ref={videoRef}
        src={ad.mediaUrl}
        autoPlay
        playsInline
        preload="auto"
        muted={isMuted}
        onPlay={handlePlay}
        onPlaying={() => setHasPlaybackStarted(true)}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={() => finishOnce()}
        onClick={handleClickThrough}
        className="w-full h-full object-contain bg-black cursor-pointer"
      />

      {/* Minimal spinner while ad frame 1 buffers (countdown NEVER ticks until video actually plays) */}
      {!hasPlaybackStarted && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 pointer-events-none z-10">
          <div className="w-8 h-8 rounded-full border-2 border-amber-400/25 border-t-amber-400 animate-spin" />
        </div>
      )}

      {/* Top Left Badge */}
      <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10 pointer-events-none">
        <span className="px-1.5 py-0.5 rounded bg-black/75 text-white/90 text-[8.5px] font-bold uppercase tracking-wider">
          {badgeLabel}
        </span>
      </div>

      {/* Top Right Mute Toggle */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsMuted((m) => !m);
        }}
        className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 border border-white/15 text-white z-10 cursor-pointer"
        aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
      >
        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      {/* Bottom Controls: ClickThrough CTA + Skip Button (max 5s) */}
      <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 z-10">
        {ad.clickThroughUrl ? (
          <button
            type="button"
            onClick={handleClickThrough}
            className="px-3 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-[11px] font-black flex items-center gap-1 shadow-lg active:scale-95 transition-transform cursor-pointer"
          >
            <span>En savoir plus</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          disabled={!hasPlaybackStarted || countdown > 0}
          onClick={handleSkip}
          className={`px-3.5 py-1.5 rounded-full text-[11px] font-black flex items-center gap-1 shadow-lg transition-all ${
            !hasPlaybackStarted || countdown > 0
              ? 'bg-black/80 text-white/85 border border-white/20 cursor-default'
              : 'bg-white text-black hover:bg-slate-100 active:scale-95 cursor-pointer'
          }`}
        >
          {!hasPlaybackStarted ? (
            <span>Ignorer dans {safeSkipDelay}s</span>
          ) : countdown > 0 ? (
            <span>Ignorer dans {countdown}s</span>
          ) : (
            <>
              <span>Ignorer</span>
              <SkipForward className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
