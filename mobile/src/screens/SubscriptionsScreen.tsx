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
import {
  initiateSasPayCheckout,
  verifySasPayTransaction,
  RemoteCommercialConfig,
} from '../services/api';
import { AppLanguage, getUserSettings, subscribeUserSettings } from '../services/userSettings';
import { tr } from '../services/i18n';

interface SubscriptionsScreenProps {
  plans: SubscriptionPlan[];
  isVip: boolean;
  authUser: AuthUser | null;
  commercializationEnabled?: boolean;
  freeMode?: RemoteCommercialConfig['freeMode'];
  proMode?: RemoteCommercialConfig['proMode'];
  onAuthUserUpdated?: (user: AuthUser) => void;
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
  onAuthUserUpdated,
  onRequireAuth,
  onBack,
}) => {
  const defaultPaidPlan = plans.find((p) => p.id !== 'free')?.id || 'vip-monthly';
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPaidPlan);
  const [lang, setLang] = useState<AppLanguage>(() => getUserSettings().language);
  const [isCheckingGateway, setIsCheckingGateway] = useState<boolean>(false);
  const [isVerifyingTx, setIsVerifyingTx] = useState<boolean>(false);
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [pendingTxId, setPendingTxId] = useState<string>(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('payment_tx');
      if (fromUrl) return fromUrl;
      return localStorage.getItem('koda_pending_payment_tx') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    return subscribeUserSettings((s) => setLang(s.language));
  }, []);

  const handleVerifyPendingPayment = async (txIdToCheck: string) => {
    if (!txIdToCheck) return;
    setIsVerifyingTx(true);
    try {
      const res = await verifySasPayTransaction(txIdToCheck);
      if (res.success && res.status === 'SUCCESS') {
        try {
          localStorage.removeItem('koda_pending_payment_tx');
        } catch {}
        setPendingTxId('');
        if (res.user && onAuthUserUpdated) {
          onAuthUserUpdated(res.user);
        }
        setGatewayNotice(
          lang === 'en'
            ? 'Payment confirmed! Your Koda PRO subscription is now active.'
            : 'Paiement confirmé ! Votre abonnement Koda PRO est maintenant actif.'
        );
      } else if (res.status === 'FAILED' || res.status === 'CANCELLED' || res.status === 'EXPIRED') {
        try {
          localStorage.removeItem('koda_pending_payment_tx');
        } catch {}
        setPendingTxId('');
        setGatewayNotice(
          lang === 'en'
            ? 'Payment was not completed. You can try again whenever you want.'
            : 'Le paiement n’a pas abouti. Vous pouvez réessayer à tout moment.'
        );
      } else {
        setGatewayNotice(
          lang === 'en'
            ? 'Payment is still pending confirmation. Complete it in the checkout tab then tap Verify.'
            : 'Paiement en attente de confirmation. Finalisez sur la page SasPay puis cliquez sur Vérifier.'
        );
      }
    } catch {
      setGatewayNotice(
        lang === 'en'
          ? 'Unable to verify payment right now.'
          : 'Impossible de vérifier le paiement pour le moment.'
      );
    } finally {
      setIsVerifyingTx(false);
    }
  };

  // Auto-verify pending transaction when user returns to the app after SasPay checkout
  useEffect(() => {
    if (!pendingTxId || isVip) return;
    const onResume = () => {
      if (document.visibilityState === 'visible' || !document.hidden) {
        handleVerifyPendingPayment(pendingTxId);
      }
    };
    window.addEventListener('focus', onResume);
    document.addEventListener('visibilitychange', onResume);
    return () => {
      window.removeEventListener('focus', onResume);
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [pendingTxId, isVip]);

  const handlePayMobileMoney = async () => {
    if (!authUser) {
      onRequireAuth();
      return;
    }
    const targetPlanId = selectedPlanId === 'free' ? defaultPaidPlan : selectedPlanId;
    setIsCheckingGateway(true);
    setGatewayNotice(null);
    try {
      const resp = await initiateSasPayCheckout(targetPlanId, authUser.id);
      if (resp.success && resp.checkoutUrl && resp.txId) {
        setPendingTxId(resp.txId);
        try {
          localStorage.setItem('koda_pending_payment_tx', resp.txId);
        } catch {}
        const win = window.open(resp.checkoutUrl, '_blank', 'noopener,noreferrer');
        if (!win) {
          window.location.href = resp.checkoutUrl;
        }
        setGatewayNotice(
          lang === 'en'
            ? 'Secure SasPay checkout opened. Return here after paying to activate Koda PRO automatically.'
            : 'Page de paiement sécurisée SasPay ouverte. Revenez ici après le règlement pour activer Koda PRO automatiquement.'
        );
      } else {
        setGatewayNotice(
          resp.error ||
            (lang === 'en'
              ? 'Unable to start SasPay checkout right now.'
              : 'Impossible de lancer le paiement SasPay pour le moment.')
        );
      }
    } catch {
      setGatewayNotice(
        lang === 'en'
          ? 'Unable to reach payment gateway right now. Please try again shortly.'
          : 'Passerelle SasPay momentanément indisponible. Réessayez dans quelques instants.'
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

      {pendingTxId && !isVip && (
        <button
          type="button"
          disabled={isVerifyingTx}
          onClick={() => handleVerifyPendingPayment(pendingTxId)}
          className="mt-2.5 w-full py-2.5 px-4 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-extrabold text-xs active:scale-98 transition-all cursor-pointer disabled:opacity-60"
        >
          {isVerifyingTx
            ? lang === 'en'
              ? 'Verifying payment...'
              : 'Vérification du paiement...'
            : lang === 'en'
              ? 'Verify my SasPay payment'
              : 'Vérifier mon paiement SasPay'}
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
