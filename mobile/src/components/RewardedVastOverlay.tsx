import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, ExternalLink, X, CheckCircle2, Gift, Loader2, ShieldCheck } from 'lucide-react';
import { ParsedVastAd, resolveVastAd, fireVastBeacons } from '../services/vastPlayer';

interface RewardedVastOverlayProps {
  vastTagUrl: string;
  fallbackVastTagUrl?: string;
  fallbackBannerZoneId?: string;
  fallbackBannerSeconds?: number;
  refererUrl?: string;
  rewardLabel?: string;
  onRewardGranted: () => void;
  onClose: () => void;
}

export const RewardedVastOverlay: React.FC<RewardedVastOverlayProps> = ({
  vastTagUrl,
  fallbackVastTagUrl,
  fallbackBannerZoneId = '6154262',
  fallbackBannerSeconds = 10,
  refererUrl = 'https://app.koda-app.site/',
  rewardLabel = '+1 téléchargement débloqué',
  onRewardGranted,
  onClose,
}) => {
  const [ad, setAd] = useState<ParsedVastAd | null>(null);
  const [fallbackBannerActive, setFallbackBannerActive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [isMuted, setIsMuted] = useState(false);
  const [durationSec, setDurationSec] = useState<number>(15);
  const [currentSec, setCurrentSec] = useState<number>(0);
  const [rewardGranted, setRewardGranted] = useState(false);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bannerSlotRef = useRef<HTMLDivElement | null>(null);
  const lastTimeRef = useRef<number>(0);
  const watchedRealSecRef = useRef<number>(0);
  const grantedRef = useRef<boolean>(false);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firedRef = useRef({
    impression: false,
    start: false,
    q1: false,
    q2: false,
    q3: false,
    complete: false,
  });

  const activateBannerFallback = () => {
    if (grantedRef.current) return;
    setAd(null);
    setIsLoading(false);
    setDurationSec(fallbackBannerSeconds);
    setCurrentSec(0);
    setFallbackBannerActive(true);
  };

  const grantRewardOnce = () => {
    if (grantedRef.current) return;
    grantedRef.current = true;
    setRewardGranted(true);
    setShowQuitConfirm(false);
    if (ad && !firedRef.current.complete) {
      firedRef.current.complete = true;
      fireVastBeacons(ad.trackingEvents.complete);
    }
    autoCloseTimerRef.current = setTimeout(() => {
      onRewardGranted();
    }, 1400);
  };

  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
    };
  }, []);

  // Niveau 1 (Vertical VAST) -> Niveau 2 (In-Stream VAST) -> Niveau 3 (Secours Afrique Bannière 300x250 10s)
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setFallbackBannerActive(false);
    setAd(null);
    setCurrentSec(0);
    lastTimeRef.current = 0;
    watchedRealSecRef.current = 0;
    firedRef.current = { impression: false, start: false, q1: false, q2: false, q3: false, complete: false };

    const hardTimeout = setTimeout(() => {
      if (!cancelled && !grantedRef.current) {
        activateBannerFallback();
      }
    }, 6500);

    (async () => {
      try {
        let parsed = await resolveVastAd(vastTagUrl, 0, refererUrl);
        if ((!parsed || !parsed.mediaUrl) && fallbackVastTagUrl && fallbackVastTagUrl !== vastTagUrl) {
          parsed = await resolveVastAd(fallbackVastTagUrl, 0, refererUrl);
        }
        if (cancelled) return;
        clearTimeout(hardTimeout);
        if (!parsed?.mediaUrl) {
          activateBannerFallback();
          return;
        }
        setDurationSec(Math.max(5, Math.round(parsed.durationSec || 15)));
        setAd(parsed);
        setIsLoading(false);
      } catch {
        if (!cancelled) {
          clearTimeout(hardTimeout);
          activateBannerFallback();
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(hardTimeout);
    };
  }, [vastTagUrl, fallbackVastTagUrl, refererUrl]);

  // Niveau 3 : Injection de la bannière ExoClick 300x250 + compteur réel 10s (pausé si app en arrière-plan)
  useEffect(() => {
    if (!fallbackBannerActive || grantedRef.current) return;

    const host = bannerSlotRef.current;
    if (host && fallbackBannerZoneId) {
      host.innerHTML = '';
      const ins = document.createElement('ins');
      ins.className = 'eas6a97888e10';
      ins.setAttribute('data-zoneid', fallbackBannerZoneId);
      host.appendChild(ins);

      const existingScript = document.querySelector('script[src*="a.magsrv.com/ad-provider.js"]');
      if (!existingScript) {
        const sc = document.createElement('script');
        sc.async = true;
        sc.type = 'application/javascript';
        sc.src = 'https://a.magsrv.com/ad-provider.js';
        document.head.appendChild(sc);
      }
      try {
        ((window as any).AdProvider = (window as any).AdProvider || []).push({ serve: {} });
      } catch {
        // ignore ad provider init errors
      }
    }

    const tick = setInterval(() => {
      if (document.hidden || showQuitConfirm || grantedRef.current) return;
      setCurrentSec((prev) => {
        const next = prev + 0.25;
        if (next >= fallbackBannerSeconds) {
          clearInterval(tick);
          grantRewardOnce();
          return fallbackBannerSeconds;
        }
        return next;
      });
    }, 250);

    return () => clearInterval(tick);
  }, [fallbackBannerActive, fallbackBannerZoneId, fallbackBannerSeconds, showQuitConfirm]);

  // Autoplay vidéo VAST + pause si app en arrière-plan + bascule automatique vers Bannière si le MP4 bloque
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

    const handleVisibility = () => {
      if (!videoRef.current || grantedRef.current) return;
      if (document.hidden) {
        videoRef.current.pause();
      } else if (!showQuitConfirm) {
        videoRef.current.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const stallGuard = setTimeout(() => {
      if (videoRef.current && videoRef.current.currentTime < 0.1 && !grantedRef.current) {
        activateBannerFallback();
      }
    }, 6500);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      clearTimeout(stallGuard);
    };
  }, [ad, isLoading, showQuitConfirm]);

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
    if (!ad || !videoRef.current || grantedRef.current) return;
    const v = videoRef.current;
    const cur = v.currentTime || 0;
    const dur = Number.isFinite(v.duration) && v.duration > 1 ? v.duration : ad.durationSec || 15;
    if (Math.abs(dur - durationSec) > 0.5) {
      setDurationSec(dur);
    }

    const dt = cur - lastTimeRef.current;
    if (dt > 0 && dt <= 1.25) {
      watchedRealSecRef.current += dt;
    }
    lastTimeRef.current = cur;
    setCurrentSec(cur);

    const pct = dur > 0 ? cur / dur : 0;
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

    const minRequiredWatch = Math.max(4, dur * 0.85);
    if (pct >= 0.985 && watchedRealSecRef.current >= minRequiredWatch) {
      grantRewardOnce();
    }
  };

  const handleEnded = () => {
    if (grantedRef.current) return;
    const dur = videoRef.current?.duration || ad?.durationSec || 15;
    const minRequiredWatch = Math.max(3, Math.min(dur * 0.75, dur - 1));
    if (watchedRealSecRef.current >= minRequiredWatch || dur <= 6) {
      grantRewardOnce();
    } else {
      activateBannerFallback();
    }
  };

  const handleRequestClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (rewardGranted) {
      if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
      onRewardGranted();
      return;
    }
    if (isLoading) {
      onClose();
      return;
    }
    videoRef.current?.pause();
    setShowQuitConfirm(true);
  };

  const handleResumeAd = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowQuitConfirm(false);
    videoRef.current?.play().catch(() => {});
  };

  const handleClickThrough = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!ad?.clickThroughUrl) return;
    fireVastBeacons(ad.clickTrackings);
    window.open(ad.clickThroughUrl, '_blank', 'noopener,noreferrer');
  };

  const remainingSec = Math.max(0, Math.ceil(durationSec - currentSec));
  const progressPct = durationSec > 0 ? Math.min(100, Math.max(0, (currentSec / durationSec) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-[220] bg-black flex flex-col items-center justify-center select-none">
      {/* Top Status & Controls Bar */}
      <div
        className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-2 px-3.5 pb-3 bg-gradient-to-b from-black/85 via-black/45 to-transparent"
        style={{ paddingTop: 'max(14px, env(safe-area-inset-top, 14px))' }}
      >
        {rewardGranted ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500 text-black text-xs font-black shadow-lg">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Récompense obtenue !</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 border border-amber-400/40 backdrop-blur-md text-[11px] font-bold text-amber-200">
            <Gift className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              {isLoading ? 'Chargement de la pub...' : `Récompense dans ${remainingSec}s`}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          {ad && !fallbackBannerActive && !rewardGranted && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!videoRef.current) return;
                const next = !isMuted;
                videoRef.current.muted = next;
                setIsMuted(next);
              }}
              className="w-9 h-9 rounded-full bg-black/70 border border-white/20 text-white flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={handleRequestClose}
            className={`h-9 rounded-full flex items-center justify-center gap-1 font-black text-xs active:scale-90 transition-transform cursor-pointer ${
              rewardGranted
                ? 'px-3.5 bg-white text-black shadow-xl'
                : 'w-9 bg-black/60 border border-white/20 text-white/75'
            }`}
            aria-label="Fermer la publicité"
          >
            <X className="w-4 h-4" />
            {rewardGranted && <span>Fermer</span>}
          </button>
        </div>
      </div>

      {/* Center Content: Loader / Video VAST / Africa 300x250 Banner Fallback */}
      {isLoading ? (
        <div className="flex flex-col items-center gap-3 text-center px-6">
          <Loader2 className="w-10 h-10 text-amber-400 animate-spin" />
          <p className="text-sm font-bold text-white">Préparation de votre annonce...</p>
          <p className="text-[11px] text-slate-400">
            Patientez jusqu’à la fin du compteur pour débloquer votre téléchargement gratuit.
          </p>
        </div>
      ) : fallbackBannerActive ? (
        <div className="w-full h-full flex flex-col items-center justify-center px-4 bg-gradient-to-b from-[#0b0e17] via-black to-[#0b0e17]">
          <div className="w-full max-w-[340px] rounded-2xl bg-[#131826] border border-white/10 p-4 flex flex-col items-center gap-3 shadow-2xl">
            <div className="w-full flex items-center justify-between text-[10px] text-slate-400">
              <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black uppercase tracking-wider">
                Sponsorisé
              </span>
              <span className="flex items-center gap-1 text-emerald-400 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Téléchargement vérifié</span>
              </span>
            </div>

            {/* Zone Bannière ExoClick 300x250 (taux de remplissage optimal en Afrique) */}
            <div className="w-[300px] min-h-[250px] rounded-xl bg-black/70 border border-white/10 flex items-center justify-center overflow-hidden">
              <div ref={bannerSlotRef} className="w-[300px] h-[250px] flex items-center justify-center" />
            </div>

            <p className="text-[11px] text-slate-300 text-center leading-relaxed">
              {rewardGranted
                ? 'Merci ! Votre téléchargement est débloqué.'
                : `Patientez ${remainingSec} seconde${remainingSec > 1 ? 's' : ''} pour débloquer ce téléchargement gratuitement.`}
            </p>
          </div>
        </div>
      ) : ad ? (
        <div className="relative w-full h-full flex items-center justify-center bg-black">
          <video
            ref={videoRef}
            src={ad.mediaUrl}
            playsInline
            autoPlay
            muted={isMuted}
            disablePictureInPicture
            controlsList="nodownload noplaybackrate nofullscreen"
            onPlay={handlePlay}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleEnded}
            onError={() => {
              if (!grantedRef.current) {
                activateBannerFallback();
              }
            }}
            onClick={handleClickThrough}
            className="w-full h-full object-contain bg-black"
          />
        </div>
      ) : null}

      {/* Bottom Info + Progress Bar (shown for both Video VAST and Banner Fallback) */}
      {!isLoading && (ad || fallbackBannerActive) && (
        <div
          className="absolute bottom-0 inset-x-0 z-30 px-4 pt-8 bg-gradient-to-t from-black/90 via-black/55 to-transparent space-y-2.5"
          style={{ paddingBottom: 'max(18px, env(safe-area-inset-bottom, 18px))' }}
        >
          {rewardGranted ? (
            <div className="p-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 backdrop-blur-md flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-emerald-300 truncate">{rewardLabel}</p>
                  <p className="text-[10px] text-slate-200 truncate">Démarrage du téléchargement...</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (autoCloseTimerRef.current) clearTimeout(autoCloseTimerRef.current);
                  onRewardGranted();
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-400 text-black font-black text-[11px] shrink-0 cursor-pointer"
              >
                Continuer
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black uppercase tracking-wider mb-1">
                  Sponsorisé
                </span>
                <p className="text-[11px] text-slate-200 font-semibold truncate">
                  {fallbackBannerActive
                    ? 'Patientez jusqu’à la fin du compteur pour débloquer'
                    : 'Regardez la vidéo jusqu’à la fin pour débloquer ce téléchargement'}
                </p>
              </div>
              {ad?.clickThroughUrl && !fallbackBannerActive && (
                <button
                  type="button"
                  onClick={handleClickThrough}
                  className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>Découvrir</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {/* Smooth Progress Bar */}
          <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                rewardGranted ? 'bg-emerald-400' : 'bg-gradient-to-r from-amber-400 to-orange-500'
              }`}
              style={{ width: `${rewardGranted ? 100 : progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Anti-skip Confirmation Dialog if user tries to close early */}
      {showQuitConfirm && !rewardGranted && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[230] bg-black/80 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="w-full max-w-[310px] rounded-2xl bg-[#141722] border border-amber-400/35 p-5 text-center space-y-3.5 shadow-2xl">
            <h4 className="text-sm font-black text-white">Abandonner la récompense ?</h4>
            <p className="text-xs text-slate-300 leading-relaxed">
              Si vous fermez maintenant, votre téléchargement gratuit ne sera pas débloqué.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleResumeAd}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-black font-black text-xs active:scale-95 transition-transform cursor-pointer"
              >
                Continuer ({remainingSec}s)
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="w-full py-2 rounded-xl bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Quitter sans récompense
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
