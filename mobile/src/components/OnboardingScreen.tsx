import React, { useState, useRef } from 'react';
import {
  ChevronRight,
  Sparkles,
  Film,
  Clapperboard,
  Crown,
  Check,
  Play,
  Heart,
  Unlock,
  Search,
  Star,
  Flame,
  Home,
  Compass,
  Bookmark,
  ShieldCheck,
} from 'lucide-react';

interface OnboardingScreenProps {
  onFinish: () => void;
}

const SLIDES = [
  {
    id: 1,
    badge: 'Accueil & Films 4K',
    title: 'Votre cinéma 4K dans la poche',
    description:
      'Retrouvez les derniers films, séries et animés en VF & VOSTFR sur une interface sombre, fluide et ultra rapide.',
    accent: 'from-amber-300 via-amber-400 to-orange-500',
    icon: Film,
  },
  {
    id: 2,
    badge: 'Shows & Shorts Débloqués',
    title: 'Tous les épisodes 100% débloqués',
    description:
      'Regardez vos Drama Shorts de 30 à 60+ épisodes sans blocage : chaque cadenas est ouvert rien que pour vous.',
    accent: 'from-emerald-300 via-teal-400 to-cyan-400',
    icon: Clapperboard,
  },
  {
    id: 3,
    badge: 'Compte & Pass VIP Koda',
    title: 'Expérience VIP sans aucune pub',
    description:
      'Gérez votre compte, vos favoris et passez au Pass VIP pour profiter d’une lecture 4K illimitée sans coupure.',
    accent: 'from-rose-400 via-pink-500 to-amber-400',
    icon: Crown,
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onFinish }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const isLast = currentIndex === SLIDES.length - 1;
  const slide = SLIDES[currentIndex];
  const Icon = slide.icon;

  const handleNext = () => {
    if (isLast) {
      onFinish();
    } else {
      setCurrentIndex((prev) => Math.min(prev + 1, SLIDES.length - 1));
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (diff > 45 && currentIndex < SLIDES.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else if (diff < -45 && currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
    touchStartX.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#06080e] text-white flex flex-col justify-between overflow-hidden select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Ambient Background Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[220px] rounded-full bg-amber-500/10 blur-3xl" />

      {/* Top Header */}
      <div className="relative z-20 flex items-center justify-between px-5 pt-5">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/koda-icon.png"
            alt="Koda"
            className="w-8 h-8 rounded-xl object-cover border border-amber-400/40 shadow-lg shadow-amber-500/20"
          />
          <span className="font-black text-base tracking-wider bg-gradient-to-r from-amber-300 via-white to-rose-400 bg-clip-text text-transparent">
            KODA
          </span>
        </div>

        {!isLast && (
          <button
            onClick={onFinish}
            className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-bold text-slate-300 transition-all cursor-pointer"
          >
            Passer
          </button>
        )}
      </div>

      {/* Realistic Phone Mockup Showcase of Real Koda Pages */}
      <div className="relative flex-1 flex items-center justify-center px-5 py-2">
        <div className="relative w-full max-w-[290px] h-[390px] rounded-[2rem] border-[3px] border-white/15 bg-[#0b0e17] shadow-[0_25px_70px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col">
          {/* Phone Notch */}
          <div className="w-20 h-3.5 bg-black rounded-b-xl mx-auto shrink-0 border-x border-b border-white/10" />

          {/* SLIDE 1: ACCUEIL & FILMS 4K */}
          {currentIndex === 0 && (
            <div className="flex-1 flex flex-col justify-between p-3 overflow-hidden">
              {/* Mini App Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black tracking-wide text-amber-400">KODA</span>
                <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/8 border border-white/10 text-[9px] text-slate-400">
                  <Search className="w-2.5 h-2.5 text-slate-400" />
                  <span>Films, séries, animés...</span>
                </div>
              </div>

              {/* Hero Banner Card */}
              <div className="relative h-32 rounded-2xl overflow-hidden border border-amber-400/30 bg-gradient-to-tr from-[#1a1025] via-[#261838] to-[#3b2016] p-3 flex flex-col justify-end shadow-lg">
                <div className="absolute top-2 left-2 flex items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black font-black text-[8px]">4K UHD</span>
                  <span className="px-1.5 py-0.5 rounded bg-black/70 text-emerald-300 font-bold text-[8px] border border-emerald-400/30">VF • VOSTFR</span>
                </div>
                <div className="text-xs font-black text-white leading-tight">Nouveautés Cinéma & Séries</div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[9px] text-slate-300 flex items-center gap-1">
                    <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" /> 9.4 • Action / Sci-Fi
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white text-black font-black text-[9px] flex items-center gap-1">
                    <Play className="w-2.5 h-2.5 fill-black" /> Regarder
                  </span>
                </div>
              </div>

              {/* Films Carousel */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-black text-white">
                  <span className="flex items-center gap-1"><Flame className="w-3 h-3 text-rose-500" /> Tendances Films</span>
                  <span className="text-amber-400 text-[9px]">Voir tout</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { title: 'Blade Runner', badge: 'VF', grad: 'from-cyan-900 to-slate-900' },
                    { title: 'Solo Leveling', badge: '4K', grad: 'from-purple-900 to-slate-900' },
                    { title: 'Dune II', badge: 'HD', grad: 'from-amber-900 to-slate-900' },
                  ].map((f) => (
                    <div key={f.title} className={`h-24 rounded-xl bg-gradient-to-b ${f.grad} border border-white/10 p-1.5 flex flex-col justify-between`}>
                      <span className="self-end px-1 py-0.2 rounded bg-black/70 text-[7px] font-black text-amber-300">{f.badge}</span>
                      <span className="text-[8px] font-bold text-white leading-tight truncate">{f.title}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Nav Preview */}
              <div className="flex items-center justify-around pt-1.5 border-t border-white/10 text-[8px] text-slate-400">
                <span className="flex flex-col items-center text-amber-400 font-bold"><Home className="w-3.5 h-3.5" />Accueil</span>
                <span className="flex flex-col items-center"><Compass className="w-3.5 h-3.5" />Explorer</span>
                <span className="flex flex-col items-center"><Clapperboard className="w-3.5 h-3.5" />Shorts</span>
                <span className="flex flex-col items-center"><Bookmark className="w-3.5 h-3.5" />Ma Liste</span>
              </div>
            </div>
          )}

          {/* SLIDE 2: SHOWS & SHORTS AVEC TOUS LES ÉPISODES DÉBLOQUÉS */}
          {currentIndex === 1 && (
            <div className="flex-1 flex flex-col justify-between p-3 overflow-hidden">
              {/* Top Short Show Header */}
              <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-gradient-to-r from-rose-950/60 to-[#141926] border border-rose-500/30">
                <div className="w-11 h-14 rounded-xl bg-gradient-to-br from-rose-500 to-purple-700 flex items-center justify-center shrink-0 shadow-md">
                  <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-black font-black text-[7px] uppercase">100% Débloqué</span>
                    <span className="text-[8px] text-rose-300 font-bold flex items-center gap-0.5"><Heart className="w-2.5 h-2.5 fill-rose-500 text-rose-500" /> 18.4k</span>
                  </div>
                  <p className="text-[11px] font-black text-white truncate mt-0.5">Drama Short • 60 Épisodes</p>
                  <p className="text-[8.5px] text-slate-300">Lecture verticale HD sans limite</p>
                </div>
              </div>

              {/* Episode Grid Showing Open Padlocks (Unlock) */}
              <div className="space-y-1.5 flex-1 flex flex-col justify-center">
                <div className="flex items-center justify-between text-[9px] font-bold">
                  <span className="text-white">Liste des épisodes (1 - 20)</span>
                  <span className="text-emerald-400 flex items-center gap-1">
                    <Unlock className="w-2.5 h-2.5" /> Tous ouverts
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 20 }, (_, i) => i + 1).map((ep) => {
                    const showOpenLock = ep > 10;
                    return (
                      <div
                        key={ep}
                        className={`relative py-2 rounded-lg flex items-center justify-center font-bold text-[8.5px] border ${
                          ep === 1
                            ? 'bg-rose-500 text-black border-rose-400'
                            : 'bg-[#181d27] text-white border-white/10'
                        }`}
                      >
                        <span>EP {ep}</span>
                        {showOpenLock && (
                          <Unlock className="w-2 h-2 text-emerald-400 absolute top-0.5 right-0.5" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Pill */}
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-center text-[9px] font-bold text-emerald-300">
                ✓ Aucun épisode payant — Tout est déjà débloqué !
              </div>
            </div>
          )}

          {/* SLIDE 3: COMPTE & PASS VIP SOUSCRIPTION */}
          {currentIndex === 2 && (
            <div className="flex-1 flex flex-col justify-between p-3 overflow-hidden">
              {/* Profile Header */}
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-amber-400 to-rose-500 flex items-center justify-center text-black font-black text-xs">
                    K
                  </div>
                  <div>
                    <p className="text-[11px] font-black text-white">Mon Compte Koda</p>
                    <p className="text-[8.5px] text-emerald-400 font-semibold">Synchronisé en temps réel</p>
                  </div>
                </div>
                <Crown className="w-4 h-4 text-amber-400" />
              </div>

              {/* VIP Plan Card */}
              <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500/20 via-[#1a1625] to-rose-500/15 border border-amber-400/40 space-y-2 shadow-lg">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black font-black text-[8px] uppercase">
                    Pass VIP Koda
                  </span>
                  <span className="text-[11px] font-black text-amber-300">4K Illimitée</span>
                </div>
                <p className="text-[11px] font-extrabold text-white">Supprimez 100% des publicités</p>
                <div className="space-y-1 text-[8.5px] text-slate-200">
                  <div className="flex items-center gap-1.5"><Check className="w-3 h-3 text-emerald-400" /> 0 coupure pub sur Films, Séries & Shorts</div>
                  <div className="flex items-center gap-1.5"><Check className="w-3 h-3 text-emerald-400" /> Serveurs ultra-rapides prioritaires</div>
                  <div className="flex items-center gap-1.5"><Check className="w-3 h-3 text-emerald-400" /> Mises à jour auto en arrière-plan</div>
                </div>
                <div className="w-full py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-black font-black text-[9.5px] text-center">
                  Activer le Pass VIP
                </div>
              </div>

              {/* Security & OTA Ready Footer */}
              <div className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 text-[8.5px] text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Favoris, historique et notifications push inclus</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Copy + Dots + CTA */}
      <div className="relative z-20 px-6 pb-6 pt-1 space-y-4 bg-gradient-to-t from-[#06080e] via-[#06080e]/95 to-transparent">
        <div className="text-center space-y-1.5 max-w-sm mx-auto">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/10 text-[10px] font-bold text-amber-300">
            <Icon className="w-3 h-3" />
            <span>{slide.badge}</span>
          </div>
          <h1 className="text-xl font-black tracking-tight leading-tight">
            <span className={`bg-gradient-to-r ${slide.accent} bg-clip-text text-transparent`}>
              {slide.title}
            </span>
          </h1>
          <p className="text-[11.5px] text-slate-300 leading-relaxed">
            {slide.description}
          </p>
        </div>

        {/* Pagination Dots */}
        <div className="flex items-center justify-center gap-2">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              onClick={() => setCurrentIndex(idx)}
              aria-label={`Slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                idx === currentIndex
                  ? 'w-7 bg-gradient-to-r from-amber-400 to-rose-500'
                  : 'w-2 bg-white/25 hover:bg-white/40'
              }`}
            />
          ))}
        </div>

        {/* Primary Action Button */}
        <button
          onClick={handleNext}
          className="w-full max-w-sm mx-auto py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-black font-black text-sm shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
        >
          {isLast ? (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Commencer sur Koda</span>
              <Check className="w-4 h-4" />
            </>
          ) : (
            <>
              <span>Suivant</span>
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
