import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ExternalLink, SkipForward, Loader2 } from 'lucide-react';
import { ParsedVastAd, resolveVastAd, fireVastBeacons } from '../services/vastPlayer';

interface VastPreRollOverlayProps {
  vastTagUrl: string;
  skipDelaySeconds?: number;
  badgeLabel?: string;
  onFinish: () => void;
}

export const VastPreRollOverlay: React.FC<VastPreRollOverlayProps> = ({
  vastTagUrl,
  skipDelaySeconds = 5,
  badgeLabel = 'Publicité',
  onFinish,
}) => {
  const safeSkipDelay = Math.min(5, Math.max(1, Number(skipDelaySeconds) || 5));
  const [ad, setAd] = useState<ParsedVastAd | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [countdown, setCountdown] = useState(safeSkipDelay);
  const [isMuted, setIsMuted] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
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

  // Resolve VAST XML tag directly on device; fallback immediately if no-fill or timeout
  useEffect(() => {
    let cancelled = false;
    const hardTimeout = setTimeout(() => {
      if (!cancelled && !ad) {
        finishOnce();
      }
    }, 5000);

    resolveVastAd(vastTagUrl)
      .then((parsed) => {
        if (cancelled) return;
        clearTimeout(hardTimeout);
        if (!parsed?.mediaUrl) {
          finishOnce();
          return;
        }
        setAd(parsed);
        setIsLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          clearTimeout(hardTimeout);
          finishOnce();
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(hardTimeout);
    };
  }, [vastTagUrl]);

  // Ensure playback starts reliably even if browser/WebView blocks unmuted autoplay after async fetch
  useEffect(() => {
    if (!ad || isLoading || !videoRef.current) return;
    const v = videoRef.current;
    v.play().catch((err) => {
      if (err?.name === 'NotAllowedError') {
        v.muted = true;
        setIsMuted(true);
        v.play().catch(() => {});
      }
    });
  }, [ad, isLoading]);

  // Skip countdown timer (capped at 5 seconds max)
  useEffect(() => {
    if (!ad || isLoading) return;
    setCountdown(safeSkipDelay);
    const interval = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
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
    const dur = v.duration || ad.durationSec || 15;
    if (!Number.isFinite(dur) || dur <= 0) return;
    const pct = v.currentTime / dur;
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

  if (isLoading) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-0 z-50 bg-black/95 flex flex-col items-center justify-center gap-2"
      >
        <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
        <span className="text-[11px] font-bold text-slate-300">Chargement de la publicité...</span>
      </div>
    );
  }

  if (!ad) return null;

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
        muted={isMuted}
        onPlay={handlePlay}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded}
        onError={() => finishOnce()}
        onClick={handleClickThrough}
        className="w-full h-full object-contain bg-black cursor-pointer"
      />

      {/* Top Left Badge */}
      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10 pointer-events-none">
        <span className="px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-black uppercase tracking-wider shadow">
          {badgeLabel}
        </span>
        {ad.title && (
          <span className="px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold max-w-[160px] truncate">
            {ad.title}
          </span>
        )}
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
          disabled={countdown > 0}
          onClick={handleSkip}
          className={`px-3.5 py-1.5 rounded-full text-[11px] font-black flex items-center gap-1 shadow-lg transition-all ${
            countdown > 0
              ? 'bg-black/80 text-white/85 border border-white/20 cursor-default'
              : 'bg-white text-black hover:bg-slate-100 active:scale-95 cursor-pointer'
          }`}
        >
          {countdown > 0 ? (
            <span>Passer dans {countdown}s</span>
          ) : (
            <>
              <span>Passer la pub</span>
              <SkipForward className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
