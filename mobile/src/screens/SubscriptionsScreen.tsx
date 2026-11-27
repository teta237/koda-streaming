import React, { useState } from 'react';
import { SubscriptionPlan } from '../types';
import {
  Crown,
  Check,
  ShieldCheck,
  Zap,
  Tv,
  CheckCircle2,
  Server
} from 'lucide-react';

interface SubscriptionsScreenProps {
  plans: SubscriptionPlan[];
  isVip: boolean;
  onToggleVip: () => void;
}

export const SubscriptionsScreen: React.FC<SubscriptionsScreenProps> = ({
  plans,
  isVip,
  onToggleVip,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>('vip-monthly');
  const [showActivatedToast, setShowActivatedToast] = useState<boolean>(false);

  const handleActivate = () => {
    onToggleVip();
    setShowActivatedToast(true);
    setTimeout(() => setShowActivatedToast(false), 3500);
  };

  return (
    <div className="w-full min-h-screen px-3.5 pt-4 pb-28 max-w-md mx-auto select-none bg-black">
      {/* Header VIP */}
      <div className="text-center pt-2 pb-4">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#e6b86a] via-[#f7d692] to-[#dfab52] shadow-xl shadow-amber-500/20 text-black mb-2.5">
          <Crown className="w-8 h-8 fill-current stroke-[2.5]" />
        </div>
        <h1 className="text-xl font-black text-white tracking-tight">
          Abonnements <span className="text-amber-400">Koda VIP</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
          Diffusez depuis les serveurs distants en 4K Ultra HD sans aucune publicité.
        </p>

        {isVip && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/90 text-emerald-300 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Mode VIP Actif (Lecteur 100% Sans Pub)</span>
          </div>
        )}
      </div>

      {/* Confirmation Toast */}
      {showActivatedToast && (
        <div className="mb-4 p-3 rounded-xl bg-amber-500/20 text-amber-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>Statut VIP mis à jour ! Toutes les publicités du lecteur natif sont désactivées.</span>
        </div>
      )}

      {/* Précision technique sur les serveurs & la publicité */}
      <div className="p-3 rounded-xl bg-[#121620] mb-4 space-y-1 text-slate-300">
        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
          <Server className="w-4 h-4 text-cyan-400" />
          <span>Serveurs Distants & Régie Publicitaire</span>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          • <strong className="text-slate-200">Mode Standard (Gratuit)</strong> : Les vidéos jouent depuis les serveurs avec des annonces pré-roll intégrées dans notre lecteur natif (passables après 5s).
        </p>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          • <strong className="text-amber-300">Mode VIP (Premium)</strong> : Suppression instantanée et totale de toutes les publicités vidéo. Accès direct aux flux 4K prioritaires.
        </p>
      </div>

      {/* Plans List */}
      <div className="space-y-3 mb-5">
        {plans.map((plan) => {
          const isSelected = selectedPlanId === plan.id;
          return (
            <div
              key={plan.id}
              onClick={() => setSelectedPlanId(plan.id)}
              className={`relative p-3.5 rounded-2xl cursor-pointer transition-all ${
                isSelected
                  ? 'bg-gradient-to-b from-[#1c2230] to-[#121620] ring-1 ring-amber-400/50 shadow-xl'
                  : 'bg-[#121620] hover:bg-[#1a202c]'
              }`}
            >
              {/* Dynamic Badge depending on isVip */}
              {((isVip && plan.id === 'vip-monthly') || (!isVip && plan.id === 'free')) ? (
                <div className="absolute -top-2 right-4 px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 font-black text-[9px] uppercase tracking-wider shadow">
                  FORFAIT ACTUEL
                </div>
              ) : plan.badge && (
                <div className="absolute -top-2 right-4 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-[9px] uppercase tracking-wider">
                  {plan.badge}
                </div>
              )}

              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    {plan.id !== 'free' && <Crown className="w-4 h-4 text-amber-400 fill-current" />}
                    <span>{plan.name}</span>
                  </h3>
                  <span className="text-[10px] text-slate-400">{plan.billingPeriod}</span>
                </div>

                <div className="text-right">
                  <span className="text-lg font-black text-white">{plan.price}</span>
                </div>
              </div>

              <ul className="space-y-1.5 pt-2">
                {plan.features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-xs text-slate-300">
                    <Check className={`w-3.5 h-3.5 flex-shrink-0 ${plan.id !== 'free' ? 'text-amber-400' : 'text-slate-500'}`} />
                    <span className={feat.includes('ZÉRO PUBLICITÉ') ? 'font-bold text-amber-300' : ''}>
                      {feat}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Button to Activate VIP (Direct simulation + future gateway hook) */}
      <button
        onClick={handleActivate}
        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs shadow-xl active:scale-98 transition-all flex items-center justify-center gap-2"
      >
        <Crown className="w-4 h-4 fill-current" />
        <span>{isVip ? "Désactiver le Mode VIP (Revenir au Mode Gratuit)" : "Activer le Mode VIP (Zéro Publicité)"}</span>
      </button>

      {/* Footer Info */}
      <div className="mt-4 grid grid-cols-3 gap-2 text-center pt-3">
        <div className="flex flex-col items-center">
          <ShieldCheck className="w-4 h-4 text-emerald-400 mb-0.5" />
          <span className="text-[10px] font-bold text-white">Sans Engagement</span>
        </div>
        <div className="flex flex-col items-center">
          <Zap className="w-4 h-4 text-amber-400 mb-0.5" />
          <span className="text-[10px] font-bold text-white">Direct & Immédiat</span>
        </div>
        <div className="flex flex-col items-center">
          <Tv className="w-4 h-4 text-cyan-400 mb-0.5" />
          <span className="text-[10px] font-bold text-white">4K Ultra HD</span>
        </div>
      </div>
    </div>
  );
};
