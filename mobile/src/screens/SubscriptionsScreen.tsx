import React, { useEffect, useState } from 'react';
import { SubscriptionPlan } from '../types';
import {
  ArrowLeft,
  Crown,
  Check,
  ShieldCheck,
  Zap,
  Tv,
  CheckCircle2,
  Smartphone,
  Clock,
  Info,
} from 'lucide-react';
import { AuthUser } from '../components/AccountDrawer';
import { fetchPaymentConfig, RemoteCommercialConfig } from '../services/api';
import { AppLanguage, getUserSettings, subscribeUserSettings } from '../services/userSettings';
import { tr } from '../services/i18n';

interface SubscriptionsScreenProps {
  plans: SubscriptionPlan[];
  isVip: boolean;
  authUser: AuthUser | null;
  commercializationEnabled?: boolean;
  freeMode?: RemoteCommercialConfig['freeMode'];
  proMode?: RemoteCommercialConfig['proMode'];
  onRequireAuth: () => void;
  onBack?: () => void;
}

function formatRemaining(ms: number, lang: AppLanguage): string {
  if (!ms || ms <= 0) return lang === 'en' ? 'Active' : 'Actif';
  const totalHours = Math.floor(ms / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return lang === 'en' ? `${days}d ${hours}h left` : `${days}j ${hours}h restantes`;
  return lang === 'en' ? `${hours}h left` : `${hours}h restantes`;
}

export const SubscriptionsScreen: React.FC<SubscriptionsScreenProps> = ({
  plans,
  isVip,
  authUser,
  commercializationEnabled = true,
  freeMode,
  proMode,
  onRequireAuth,
  onBack,
}) => {
  const defaultPaidPlan = plans.find((p) => p.id !== 'free')?.id || 'vip-monthly';
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPaidPlan);
  const [lang, setLang] = useState<AppLanguage>(() => getUserSettings().language);
  const [isCheckingGateway, setIsCheckingGateway] = useState<boolean>(false);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);

  useEffect(() => {
    return subscribeUserSettings((s) => setLang(s.language));
  }, []);

  const handlePayMobileMoney = async () => {
    if (!authUser) {
      onRequireAuth();
      return;
    }
    setIsCheckingGateway(true);
    setGatewayNotice(null);
    try {
      const cfg = await fetchPaymentConfig();
      if (cfg.configured) {
        setGatewayNotice(
          lang === 'en'
            ? 'SassPay Mobile Money (MTN MoMo / Orange Money) checkout will open here once final webhook credentials are active.'
            : 'Passerelle SassPay (MTN MoMo / Orange Money) détectée : finalisation du flux de paiement en cours.'
        );
      } else {
        setGatewayNotice(
          lang === 'en'
            ? 'Mobile Money payment (MTN MoMo & Orange Money via SassPay) is being finalized on the server. Free self-activation is disabled.'
            : 'Le paiement Mobile Money (MTN MoMo & Orange Money via SassPay) est en cours de finalisation côté serveur. Aucune activation gratuite non vérifiée n’est autorisée.'
        );
      }
    } catch {
      setGatewayNotice(
        lang === 'en'
          ? 'Unable to reach payment gateway right now. Please try again shortly.'
          : 'Passerelle SassPay momentanément indisponible. Réessayez dans quelques instants.'
      );
    } finally {
      setIsCheckingGateway(false);
    }
  };

  return (
    <div className="w-full min-h-screen px-3.5 pt-4 pb-28 max-w-md mx-auto select-none bg-black">
      {onBack && (
        <div className="flex items-center justify-between mb-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{tr('common.back', lang)}</span>
          </button>
        </div>
      )}

      {/* Header VIP */}
      <div className="text-center pt-2 pb-4">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#e6b86a] via-[#f7d692] to-[#dfab52] shadow-xl shadow-amber-500/20 text-black mb-2.5">
          <Crown className="w-8 h-8 fill-current stroke-[2.5]" />
        </div>
        <h1 className="text-xl font-black text-white tracking-tight">
          {tr('vip.title', lang)}
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
          {tr('vip.subtitle', lang)}
        </p>

        {isVip && authUser && (
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/90 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{tr('vip.activeBadge', lang)}</span>
            {authUser.vipRemainingMs > 0 && (
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200/90 pl-1 border-l border-emerald-500/30">
                <Clock className="w-3 h-3" />
                {formatRemaining(authUser.vipRemainingMs, lang)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Mode Gratuit vs Mode PRO Comparison */}
      <div className="mb-4 rounded-2xl bg-[#101521] border border-white/10 p-3.5">
        <div className="grid grid-cols-3 text-[10px] font-black uppercase tracking-wider pb-2 border-b border-white/10">
          <span className="text-slate-400">{lang === 'en' ? 'Feature' : 'Avantage'}</span>
          <span className="text-center text-slate-300">{lang === 'en' ? 'Free' : 'Gratuit'}</span>
          <span className="text-center text-amber-400">PRO</span>
        </div>
        <div className="divide-y divide-white/5 text-[11px]">
          <div className="grid grid-cols-3 py-2 items-center">
            <span className="text-slate-300 font-semibold">{lang === 'en' ? 'Ads' : 'Publicités'}</span>
            <span className="text-center text-slate-400">
              {freeMode?.adsEnabled === false ? 'Aucune' : 'Actives'}
            </span>
            <span className="text-center text-emerald-400 font-extrabold">
              {proMode?.noAds !== false ? '0 % Pub' : 'Actives'}
            </span>
          </div>
          <div className="grid grid-cols-3 py-2 items-center">
            <span className="text-slate-300 font-semibold">AdultZone</span>
            <span className="text-center text-slate-300">
              {lang === 'en' ? 'Unlimited + Ads' : 'Accès libre + Pubs'}
            </span>
            <span className="text-center text-emerald-400 font-extrabold">
              {lang === 'en' ? 'Unlimited Ad-Free' : 'Illimité Sans Pub'}
            </span>
          </div>
          <div className="grid grid-cols-3 py-2 items-center">
            <span className="text-slate-300 font-semibold">{lang === 'en' ? 'Quality' : 'Qualité'}</span>
            <span className="text-center text-slate-400">{freeMode?.maxResolution || '720p'}</span>
            <span className="text-center text-amber-300 font-extrabold">{proMode?.maxResolution || '4K'}</span>
          </div>
          <div className="grid grid-cols-3 py-2 items-center">
            <span className="text-slate-300 font-semibold">{lang === 'en' ? 'Downloads' : 'Téléch.'}</span>
            <span className="text-center text-slate-400">
              {typeof freeMode?.maxDailyDownloads === 'number'
                ? `${freeMode.maxDailyDownloads}/j`
                : '2/j'}
            </span>
            <span className="text-center text-emerald-400 font-extrabold">
              {proMode?.unlimitedDownloads !== false ? (lang === 'en' ? 'Unlimited' : 'Illimités') : `${proMode?.maxDailyDownloads || 10}/j`}
            </span>
          </div>
        </div>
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
              {(isVip && plan.id !== 'free' && isSelected) || (!isVip && plan.id === 'free') ? (
                <div className="absolute -top-2 right-4 px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 font-black text-[9px] uppercase tracking-wider shadow">
                  {lang === 'en' ? 'CURRENT' : 'FORFAIT ACTUEL'}
                </div>
              ) : (
                plan.badge && (
                  <div className="absolute -top-2 right-4 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-[9px] uppercase tracking-wider">
                    {plan.badge}
                  </div>
                )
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
                    <Check
                      className={`w-3.5 h-3.5 flex-shrink-0 ${
                        plan.id !== 'free' ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    />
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

      {/* Secure Action CTA (Server-verified via Auth or SassPay Mobile Money) */}
      {!authUser ? (
        <button
          type="button"
          onClick={onRequireAuth}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs shadow-xl active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Crown className="w-4 h-4 fill-current" />
          <span>{tr('vip.createAccountCta', lang)}</span>
        </button>
      ) : isVip ? (
        <div className="w-full p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{tr('vip.alreadyActive', lang)}</span>
          </div>
          <span className="text-[11px] font-black text-emerald-300">
            {formatRemaining(authUser.vipRemainingMs, lang)}
          </span>
        </div>
      ) : !commercializationEnabled ? (
        <div className="w-full p-3.5 rounded-xl bg-[#141a26] border border-white/10 text-slate-300 text-xs font-semibold flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            {lang === 'en'
              ? 'New PRO subscriptions are temporarily paused by the administrator. Active PRO accounts keep all their benefits.'
              : 'Les nouvelles souscriptions PRO sont temporairement suspendues depuis le Back-Office. Les abonnements PRO déjà actifs conservent tous leurs droits.'}
          </span>
        </div>
      ) : (
        <button
          type="button"
          disabled={isCheckingGateway}
          onClick={handlePayMobileMoney}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs shadow-xl active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Smartphone className="w-4 h-4" />
          <span>
            {isCheckingGateway ? '...' : tr('vip.payMobileMoneyCta', lang)}
          </span>
        </button>
      )}

      {gatewayNotice && (
        <div className="mt-3 p-3 rounded-xl bg-[#141a26] border border-amber-400/30 text-amber-200 text-[11px] font-semibold flex items-start gap-2 leading-relaxed">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{gatewayNotice}</span>
        </div>
      )}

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
