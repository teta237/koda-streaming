import React, { useState } from 'react';
import { Cast, Wifi, Tv, Smartphone, X, CheckCircle2, Sparkles, ExternalLink } from 'lucide-react';

interface CastModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional active <video> element to trigger HTML5 Remote Playback (Chromecast) when available */
  videoElement?: HTMLVideoElement | null;
  mediaTitle?: string;
}

export const CastModal: React.FC<CastModalProps> = ({
  isOpen,
  onClose,
  videoElement,
  mediaTitle,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLaunchCast = async () => {
    setStatusMsg(null);

    // 1. Try HTML5 Remote Playback API (Chromecast / Google Cast directly from video)
    try {
      const remote = (videoElement as any)?.remote;
      if (remote && typeof remote.prompt === 'function') {
        await remote.prompt();
        setStatusMsg('Sélectionnez votre téléviseur dans la liste qui vient de s’ouvrir.');
        return;
      }
    } catch {
      // Fall through to Android system cast picker
    }

    // 2. Try native Android bridge if present in APK
    try {
      if ((window as any).AndroidCast?.openCastSettings) {
        (window as any).AndroidCast.openCastSettings();
        setStatusMsg('Ouverture du menu de diffusion sans fil Android…');
        return;
      }
    } catch {}

    // 3. Android Intent URL to open native Cast / Smart View / Wireless Display settings
    const isAndroid = /android/i.test(navigator.userAgent || '');
    if (isAndroid) {
      try {
        window.location.href = 'intent:#Intent;action=android.settings.CAST_SETTINGS;end';
        setStatusMsg(
          'Si le menu ne s’ouvre pas automatiquement, balayez le haut de votre écran Android vers le bas et appuyez sur « Smart View », « Diffuser » ou « Cast ».'
        );
        return;
      } catch {}
    }

    setStatusMsg(
      'Sur votre téléphone, balayez la barre de raccourcis vers le bas et activez « Smart View » (Samsung), « Diffuser / Cast » (Android) ou « Recopie de l’écran » (iPhone).'
    );
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-3 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#0d1322] border border-emerald-500/30 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
              <Cast className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white leading-tight">
                Caster sur votre TV
              </h3>
              <p className="text-[11px] text-emerald-400 font-semibold">
                Aucune application à installer sur la télé
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {mediaTitle && (
            <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2 text-xs text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                Prêt à projeter : <strong className="text-white">{mediaTitle}</strong>
              </span>
            </div>
          )}

          {/* 3 Clear Steps */}
          <div className="space-y-2.5">
            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/8">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                <Wifi className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">1. Même réseau Wi-Fi obligatoire</p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  Connectez votre téléphone et votre Smart TV (ou Chromecast / Box TV) sur le <strong className="text-slate-200">même Wi-Fi</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/8">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">2. Activez la diffusion d’écran</p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  Touchez le bouton vert ci-dessous ou ouvrez <strong className="text-slate-200">Smart View / Diffuser / Cast</strong> dans la barre rapide de votre téléphone.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/8">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0 mt-0.5">
                <Tv className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">3. Choisissez votre téléviseur</p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  Sélectionnez votre TV (Samsung, LG, Hisense, Sony, Android TV…) : Koda s’affiche en plein écran avec le son !
                </p>
              </div>
            </div>
          </div>

          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-[11.5px] text-emerald-200 flex items-start gap-2 leading-snug">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLaunchCast}
            className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all cursor-pointer"
          >
            <Cast className="w-4 h-4" />
            <span>Lancer la diffusion sur ma TV</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
