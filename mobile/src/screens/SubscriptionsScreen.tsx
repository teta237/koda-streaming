import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  CreditCard,
  Clock,
  Info,
  Loader2,
  AlertTriangle,
  RefreshCw,
  UserPlus,
  LogIn,
  Lock,
  ExternalLink,
} from 'lucide-react';
import { AuthUser } from '../components/AccountDrawer';
import {
  authenticateAccount,
  cancelSasPayPayment,
  confirmSasPayOtp,
  fetchSasPayNetworks,
  initiateSasPayCheckout,
  initiateSasPaySoftpay,
  reconcileSasPayPayments,
  RemoteCommercialConfig,
  retrySasPayPayment,
  SasPayCountryItem,
  verifySasPayTransaction,
} from '../services/api';
import { AppLanguage, getUserSettings, subscribeUserSettings } from '../services/userSettings';

const COUNTRY_DIAL_CODES: Record<string, string> = {
  CM: '+237',
  CI: '+225',
  SN: '+221',
  BJ: '+229',
  BF: '+226',
  TG: '+228',
  ML: '+223',
  CG: '+242',
  CD: '+243',
  GA: '+241',
  GN: '+224',
  NE: '+227',
  TD: '+235',
  CF: '+236',
  GH: '+233',
  NG: '+234',
  KE: '+254',
  TZ: '+255',
  UG: '+256',
  RW: '+250',
  BI: '+257',
  MG: '+261',
  MA: '+212',
  TN: '+216',
  DZ: '+213',
  ZM: '+260',
  MW: '+265',
  MZ: '+258',
  ZA: '+27',
  SL: '+232',
  LR: '+231',
  GM: '+220',
  MR: '+222',
  ET: '+251',
  EG: '+20',
  FR: '+33',
  BE: '+32',
  CH: '+41',
  CA: '+1',
  US: '+1',
};

function getDialCode(countryCode: string): string {
  return COUNTRY_DIAL_CODES[String(countryCode || '').toUpperCase()] || '+';
}

function buildFullPhone(countryCode: string, localInput: string): string {
  const dial = getDialCode(countryCode);
  const raw = String(localInput || '').trim().replace(/[\s\-()]/g, '');
  if (!raw) return '';
  if (raw.startsWith('+')) return raw;
  const dialDigits = dial.replace('+', '');
  if (dialDigits && raw.startsWith(dialDigits) && raw.length > dialDigits.length + 6) {
    return `+${raw}`;
  }
  return `${dial}${raw}`;
}

interface SubscriptionsScreenProps {
  plans: SubscriptionPlan[];
  isVip: boolean;
  authUser: AuthUser | null;
  commercializationEnabled?: boolean;
  freeMode?: RemoteCommercialConfig['freeMode'];
  proMode?: RemoteCommercialConfig['proMode'];
  onAuthUserUpdated?: (user: AuthUser, token?: string) => void;
  onRequireAuth?: () => void;
  onBack?: () => void;
}

type FlowStep = 'plan' | 'auth' | 'payment' | 'confirmed';

function formatRemaining(ms: number, lang: AppLanguage): string {
  if (!ms || ms <= 0) return lang === 'en' ? 'Active' : 'Actif';
  const totalHours = Math.floor(ms / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return lang === 'en' ? `${days}d ${hours}h left` : `${days}j ${hours}h restantes`;
  return lang === 'en' ? `${hours}h left` : `${hours}h restantes`;
}

function generateIdempotencyUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `koda-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export const SubscriptionsScreen: React.FC<SubscriptionsScreenProps> = ({
  plans,
  isVip,
  authUser,
  commercializationEnabled = true,
  freeMode,
  proMode,
  onAuthUserUpdated,
  onBack,
}) => {
  const paidPlans = useMemo(() => plans.filter((p) => p.id !== 'free'), [plans]);
  const defaultPaidPlan = paidPlans[0]?.id || 'vip-monthly';

  const [step, setStep] = useState<FlowStep>('plan');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPaidPlan);
  const [lang, setLang] = useState<AppLanguage>(() => getUserSettings().language);

  // Inline Auth Step State (Step 2)
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);

  // In-App Payment Step State (Step 3)
  const [payMethod, setPayMethod] = useState<'softpay' | 'checkout'>('softpay');
  const [countries, setCountries] = useState<SasPayCountryItem[]>([]);
  const [loadingNetworks, setLoadingNetworks] = useState<boolean>(false);
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('CM');
  const [selectedNetworkCode, setSelectedNetworkCode] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [otpInput, setOtpInput] = useState<string>('');
  const [showOtpField, setShowOtpField] = useState<boolean>(false);

  // Transaction & Anti-Double-Click State
  const [isSubmittingPay, setIsSubmittingPay] = useState<boolean>(false);
  const [isVerifyingTx, setIsVerifyingTx] = useState<boolean>(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payStatusText, setPayStatusText] = useState<string | null>(null);
  const [pendingTxId, setPendingTxId] = useState<string>(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('payment_tx');
      if (fromUrl) return fromUrl;
      return localStorage.getItem('koda_pending_payment_tx') || '';
    } catch {
      return '';
    }
  });
  const [pendingCheckoutUrl, setPendingCheckoutUrl] = useState<string>('');
  const [postPushOtp, setPostPushOtp] = useState<string>('');
  const [failedTxId, setFailedTxId] = useState<string>('');
  const [activatedUser, setActivatedUser] = useState<AuthUser | null>(null);
  const [countdownSec, setCountdownSec] = useState<number>(120);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyUuid());

  const activePlan = useMemo(
    () =>
      plans.find((p) => p.id === (selectedPlanId === 'free' ? defaultPaidPlan : selectedPlanId)) ||
      paidPlans[0] ||
      plans[0],
    [plans, paidPlans, selectedPlanId, defaultPaidPlan]
  );

  useEffect(() => {
    return subscribeUserSettings((s) => setLang(s.language));
  }, []);

  // Silent reconciliation on mount for logged-in users (auto-activates if a previous payment succeeded while offline)
  useEffect(() => {
    if (!authUser || isVip) return;
    reconcileSasPayPayments(authUser.id).then((res) => {
      if (res.activated && res.user) {
        onAuthUserUpdated?.(res.user);
        setActivatedUser(res.user);
        setStep('confirmed');
      }
    });
  }, [authUser?.id]);

  // Load real SasPay Mobile Money networks when entering payment step
  useEffect(() => {
    if (step !== 'payment' || countries.length > 0) return;
    setLoadingNetworks(true);
    fetchSasPayNetworks()
      .then((list) => {
        setCountries(list);
        if (list.length > 0) {
          const preferred =
            list.find((c) => c.code === 'CM') ||
            list.find((c) => c.code === 'CI') ||
            list.find((c) => c.code === 'SN') ||
            list[0];
          setSelectedCountryCode(preferred.code);
          if (preferred.networks.length > 0) {
            setSelectedNetworkCode(preferred.networks[0].code);
            setShowOtpField(Boolean(preferred.networks[0].otpRequired));
          }
        }
      })
      .finally(() => setLoadingNetworks(false));
  }, [step, countries.length]);

  const currentCountry = useMemo(
    () => countries.find((c) => c.code === selectedCountryCode) || countries[0] || null,
    [countries, selectedCountryCode]
  );

  const currentNetwork = useMemo(
    () =>
      currentCountry?.networks.find((n) => n.code === selectedNetworkCode) ||
      currentCountry?.networks[0] ||
      null,
    [currentCountry, selectedNetworkCode]
  );

  useEffect(() => {
    if (currentCountry && currentCountry.networks.length > 0) {
      const stillValid = currentCountry.networks.some((n) => n.code === selectedNetworkCode);
      const nextNet = stillValid
        ? currentCountry.networks.find((n) => n.code === selectedNetworkCode)!
        : currentCountry.networks[0];
      if (!stillValid) setSelectedNetworkCode(nextNet.code);
      setShowOtpField(Boolean(nextNet.otpRequired));
    }
  }, [selectedCountryCode, currentCountry]);

  const handleVerifyTx = async (txIdToCheck: string, silent = false) => {
    if (!txIdToCheck) return;
    if (!silent) setIsVerifyingTx(true);
    try {
      const res = await verifySasPayTransaction(txIdToCheck);
      if (res.success && res.status === 'SUCCESS') {
        try {
          localStorage.removeItem('koda_pending_payment_tx');
        } catch {}
        setPendingTxId('');
        setPendingCheckoutUrl('');
        setFailedTxId('');
        setPayError(null);
        setPayStatusText(null);
        idempotencyKeyRef.current = generateIdempotencyUuid();
        if (res.user) {
          onAuthUserUpdated?.(res.user);
          setActivatedUser(res.user);
        }
        setStep('confirmed');
      } else if (res.status === 'FAILED' || res.status === 'CANCELLED' || res.status === 'EXPIRED') {
        try {
          localStorage.removeItem('koda_pending_payment_tx');
        } catch {}
        setPendingTxId('');
        setPendingCheckoutUrl('');
        setFailedTxId(res.status === 'FAILED' ? txIdToCheck : '');
        setPayStatusText(null);
        idempotencyKeyRef.current = generateIdempotencyUuid();
        setPayError(
          res.failureReason
            ? `Paiement non validé : ${res.failureReason}`
            : lang === 'en'
              ? 'Payment failed or was cancelled. No charge was applied — you can retry below.'
              : 'Paiement refusé ou annulé par l’opérateur. Vérifiez que votre réseau mobile (hors mode avion) et votre solde sont actifs puis réessayez.'
        );
      } else if (!silent) {
        setPayStatusText(
          lang === 'en'
            ? 'Payment still pending confirmation on your phone. Waiting for operator response...'
            : 'Paiement en attente de confirmation sur votre téléphone. Validation opérateur en cours...'
        );
      }
    } catch {
      if (!silent) {
        setPayError('Connexion temporairement interrompue. Cliquez sur « Vérifier » dès le retour du réseau.');
      }
    } finally {
      if (!silent) setIsVerifyingTx(false);
    }
  };

  const handleCancelPendingPayment = async (reason = 'Annulé par l’utilisateur') => {
    const txToCancel = pendingTxId;
    setPendingTxId('');
    setPendingCheckoutUrl('');
    setPayStatusText(null);
    setCountdownSec(120);
    idempotencyKeyRef.current = generateIdempotencyUuid();
    try {
      localStorage.removeItem('koda_pending_payment_tx');
    } catch {}
    if (txToCancel) {
      await cancelSasPayPayment(txToCancel, reason);
    }
  };

  // Auto-poll pending transaction every 4s + live 120s countdown so it NEVER spins forever
  useEffect(() => {
    if (!pendingTxId || step === 'confirmed') return;
    setCountdownSec(120);
    const poll = setInterval(() => {
      handleVerifyTx(pendingTxId, true);
    }, 4000);
    const tick = setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          clearInterval(tick);
          handleCancelPendingPayment('Délai de confirmation expiré (2 min)').then(() => {
            setPayError(
              'Aucune confirmation reçue sous 2 minutes. Vérifiez que votre téléphone capte le réseau mobile (hors mode avion) et réessayez.'
            );
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    const onResume = () => {
      if (document.visibilityState === 'visible' || !document.hidden) {
        handleVerifyTx(pendingTxId, true);
      }
    };
    window.addEventListener('focus', onResume);
    document.addEventListener('visibilitychange', onResume);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
      window.removeEventListener('focus', onResume);
      document.removeEventListener('visibilitychange', onResume);
    };
  }, [pendingTxId, step]);

  // Step 1 -> Step 2 (if guest) or Step 3 (if already logged in)
  const handleContinueFromPlan = () => {
    setPayError(null);
    setAuthError(null);
    if (selectedPlanId === 'free') {
      setSelectedPlanId(defaultPaidPlan);
    }
    if (!authUser) {
      setStep('auth');
    } else {
      setStep('payment');
    }
  };

  // Step 2: Inline Register or Login -> automatically advance to Step 3 (Payment)
  const handleInlineAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      const payload =
        authTab === 'register'
          ? { username: fullName.trim(), email: email.trim(), password }
          : { email: email.trim(), password };
      const { ok, data } = await authenticateAccount(authTab, payload);
      if (!ok || !data?.success || !data?.user) {
        setAuthError(data?.error || 'Vérifiez vos informations et réessayez.');
        return;
      }
      onAuthUserUpdated?.(data.user, data.token);
      setStep('payment');
    } catch {
      setAuthError('Serveur momentanément inaccessible. Réessayez.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Step 3a: True In-App Mobile Money Softpay
  const handleSubmitSoftpay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingPay || !authUser) return;
    setPayError(null);
    setPayStatusText(null);
    setFailedTxId('');

    if (!currentCountry || !currentNetwork) {
      setPayError('Sélectionnez votre pays et votre opérateur Mobile Money.');
      return;
    }
    const cleanPhone = buildFullPhone(currentCountry.code, phone);
    if (cleanPhone.length < 10) {
      setPayError(`Entrez un numéro valide après l’indicatif ${getDialCode(currentCountry.code)}.`);
      return;
    }

    setIsSubmittingPay(true);
    try {
      const res = await initiateSasPaySoftpay({
        planId: activePlan?.id || defaultPaidPlan,
        userId: authUser.id,
        country: currentCountry.code,
        network: currentNetwork.code,
        phone: cleanPhone,
        otp: otpInput.trim() || undefined,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (!res.success) {
        if (res.requiresOtp) setShowOtpField(true);
        setPayError(res.error || 'Paiement refusé. Vérifiez le numéro et réessayez.');
        return;
      }

      if (res.txId) {
        setPendingTxId(res.txId);
        try {
          localStorage.setItem('koda_pending_payment_tx', res.txId);
        } catch {}
      }

      if (res.checkoutUrl) {
        // Operator requires completing checkout (e.g. Wave, Orange Money, Djamo)
        setPendingCheckoutUrl(res.checkoutUrl);
        const win = window.open(res.checkoutUrl, '_blank', 'noopener,noreferrer');
        if (!win) window.location.href = res.checkoutUrl;
        setPayStatusText(
          'Validation opérateur ouverte. Finalisez le paiement puis revenez ici : votre abonnement PRO s’activera automatiquement.'
        );
      } else {
        setPayStatusText(
          `Demande envoyée sur ${cleanPhone} (${currentNetwork.name}). Confirmez avec votre code secret Mobile Money sur votre téléphone...`
        );
      }
    } finally {
      setIsSubmittingPay(false);
    }
  };

  // Step 3b: Hosted Checkout (Card / All Methods)
  const handleStartHostedCheckout = async () => {
    if (isSubmittingPay || !authUser) return;
    setIsSubmittingPay(true);
    setPayError(null);
    setPayStatusText(null);
    setFailedTxId('');
    try {
      const resp = await initiateSasPayCheckout(activePlan?.id || defaultPaidPlan, authUser.id);
      if (resp.success && resp.checkoutUrl && resp.txId) {
        setPendingTxId(resp.txId);
        setPendingCheckoutUrl(resp.checkoutUrl);
        try {
          localStorage.setItem('koda_pending_payment_tx', resp.txId);
        } catch {}
        const win = window.open(resp.checkoutUrl, '_blank', 'noopener,noreferrer');
        if (!win) window.location.href = resp.checkoutUrl;
        setPayStatusText(
          'Page sécurisée SasPay ouverte. Revenez ici après le règlement pour l’activation automatique.'
        );
      } else {
        setPayError(resp.error || 'Impossible de créer la session de paiement.');
      }
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleConfirmPostPushOtp = async () => {
    if (!pendingTxId || !postPushOtp.trim()) return;
    setIsVerifyingTx(true);
    setPayError(null);
    const res = await confirmSasPayOtp(pendingTxId, postPushOtp.trim());
    setIsVerifyingTx(false);
    if (!res.success) {
      setPayError(res.error || 'Code OTP invalide.');
      return;
    }
    setPostPushOtp('');
    setPayStatusText('Code OTP transmis ! Vérification finale en cours...');
    setTimeout(() => handleVerifyTx(pendingTxId), 2000);
  };

  const handleRetryFailed = async () => {
    if (!failedTxId || isSubmittingPay) return;
    setIsSubmittingPay(true);
    setPayError(null);
    const res = await retrySasPayPayment(failedTxId);
    setIsSubmittingPay(false);
    if (res.success) {
      setPendingTxId(failedTxId);
      setFailedTxId('');
      setPayStatusText('Nouvelle demande envoyée sur votre téléphone. Confirmez pour activer Koda PRO...');
    } else {
      setFailedTxId('');
      idempotencyKeyRef.current = generateIdempotencyUuid();
      setPayError(res.error || 'Veuillez relancer le paiement ci-dessous.');
    }
  };

  const displayUser = activatedUser || authUser;
  const expiryDateStr =
    displayUser?.vipExpiresAt && displayUser.vipExpiresAt > Date.now()
      ? new Date(displayUser.vipExpiresAt).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })
      : null;

  return (
    <div className="w-full min-h-screen px-3.5 pt-4 pb-28 max-w-6xl mx-auto select-none bg-black text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => {
            if (pendingTxId) {
              handleCancelPendingPayment('Annulé via bouton Retour');
              return;
            }
            if (step === 'payment') setStep('plan');
            else if (step === 'auth') setStep('plan');
            else onBack?.();
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'en' ? 'Back' : 'Retour'}</span>
        </button>

        {/* Compact Progress Steps */}
        {step !== 'confirmed' && (
          <div className="flex items-center gap-1 text-[10px] font-bold">
            <span className={step === 'plan' ? 'text-amber-400' : 'text-emerald-400'}>1. Offre</span>
            <span className="text-slate-600">→</span>
            {!authUser && (
              <>
                <span className={step === 'auth' ? 'text-amber-400' : step === 'payment' ? 'text-emerald-400' : 'text-slate-500'}>
                  2. Compte
                </span>
                <span className="text-slate-600">→</span>
              </>
            )}
            <span className={step === 'payment' ? 'text-amber-400' : 'text-slate-500'}>
              {authUser ? '2. Paiement' : '3. Paiement'}
            </span>
          </div>
        )}
      </div>

      {/* STEP 4: AUTOMATIC ACTIVATION CONFIRMATION */}
      {step === 'confirmed' && (
        <div className="mt-4 rounded-3xl bg-gradient-to-b from-emerald-950/60 via-[#101622] to-[#0b0f18] border border-emerald-500/40 p-6 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">Abonnement Koda PRO activé !</h1>
            <p className="text-xs text-slate-300 mt-1">
              Votre paiement a été vérifié et confirmé. Tous vos avantages PRO sont actifs immédiatement.
            </p>
          </div>
          <div className="rounded-2xl bg-black/50 border border-white/10 p-3.5 text-left space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Formule</span>
              <span className="font-extrabold text-amber-300">{activePlan?.name || 'Koda PRO'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Début</span>
              <span className="font-bold text-white">{new Date().toLocaleDateString('fr-FR')}</span>
            </div>
            {expiryDateStr && (
              <div className="flex justify-between">
                <span className="text-slate-400">Valable jusqu’au</span>
                <span className="font-bold text-emerald-300">{expiryDateStr}</span>
              </div>
            )}
            {displayUser && displayUser.vipRemainingMs > 0 && (
              <div className="flex justify-between pt-1.5 border-t border-white/10">
                <span className="text-slate-400">Décompte actif</span>
                <span className="font-black text-emerald-400">
                  {formatRemaining(displayUser.vipRemainingMs, lang)}
                </span>
              </div>
            )}
          </div>
          <ul className="text-left text-[11px] text-slate-300 space-y-1.5 px-1">
            <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> 0 % publicité dans toute l’application</li>
            <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Zone adulte illimitée sans publicité</li>
            <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-400" /> Meilleures résolutions vidéo (Full HD / 4K) &amp; téléchargements illimités</li>
          </ul>
          <button
            type="button"
            onClick={() => onBack?.()}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-black font-black text-xs cursor-pointer"
          >
            Commencer à regarder
          </button>
        </div>
      )}

      {/* STEP 1: PLAN SELECTION & COMPARISON */}
      {step === 'plan' && (
        <>
          <div className="text-center pt-1 pb-4">
            <div className="inline-flex items-center justify-center w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#e6b86a] via-[#f7d692] to-[#dfab52] shadow-xl shadow-amber-500/20 text-black mb-2">
              <Crown className="w-7 h-7 fill-current stroke-[2.5]" />
            </div>
            <h1 className="text-xl font-black text-white tracking-tight">Abonnement Koda PRO</h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
              Choisissez votre formule et activez PRO directement depuis l’application.
            </p>

            {isVip && authUser && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/90 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Mode PRO actif</span>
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
              <span className="text-slate-400">Avantage</span>
              <span className="text-center text-slate-300">Gratuit</span>
              <span className="text-center text-amber-400">PRO</span>
            </div>
            <div className="divide-y divide-white/5 text-[11px]">
              <div className="grid grid-cols-3 py-2 items-center">
                <span className="text-slate-300 font-semibold">Publicités</span>
                <span className="text-center text-slate-400">
                  {freeMode?.adsEnabled === false ? 'Aucune' : 'Actives'}
                </span>
                <span className="text-center text-emerald-400 font-extrabold">
                  {proMode?.noAds !== false ? '0 % Pub' : 'Actives'}
                </span>
              </div>
              <div className="grid grid-cols-3 py-2 items-center">
                <span className="text-slate-300 font-semibold">AdultZone</span>
                <span className="text-center text-slate-300">Accès libre + Pubs</span>
                <span className="text-center text-emerald-400 font-extrabold">Illimité Sans Pub</span>
              </div>
              <div className="grid grid-cols-3 py-2 items-center">
                <span className="text-slate-300 font-semibold">Qualité</span>
                <span className="text-center text-slate-400">{freeMode?.maxResolution || '720p'}</span>
                <span className="text-center text-amber-300 font-extrabold">{proMode?.maxResolution || '4K'}</span>
              </div>
              <div className="grid grid-cols-3 py-2 items-center">
                <span className="text-slate-300 font-semibold">Téléch.</span>
                <span className="text-center text-slate-400">
                  {typeof freeMode?.maxDailyDownloads === 'number' ? `${freeMode.maxDailyDownloads}/j` : '2/j'}
                </span>
                <span className="text-center text-emerald-400 font-extrabold">
                  {proMode?.unlimitedDownloads !== false ? 'Illimités' : `${proMode?.maxDailyDownloads || 10}/j`}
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
                      ? 'bg-gradient-to-b from-[#1c2230] to-[#121620] ring-1 ring-amber-400/60 shadow-xl'
                      : 'bg-[#121620] hover:bg-[#1a202c]'
                  }`}
                >
                  {plan.badge && (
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
                    <span className="text-lg font-black text-white">{plan.price}</span>
                  </div>
                  <ul className="space-y-1.5 pt-1">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-xs text-slate-300">
                        <Check className={`w-3.5 h-3.5 shrink-0 ${plan.id !== 'free' ? 'text-amber-400' : 'text-slate-500'}`} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {!commercializationEnabled ? (
            <div className="w-full p-3.5 rounded-xl bg-[#141a26] border border-white/10 text-slate-300 text-xs font-semibold flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Les nouvelles souscriptions PRO sont temporairement suspendues depuis le Back-Office. Les abonnements PRO déjà actifs conservent tous leurs droits.
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleContinueFromPlan}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-black text-xs shadow-xl active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4 fill-current" />
              <span>
                {isVip
                  ? `Renouveler / Prolonger (${activePlan?.price || '1,99 €'})`
                  : `Continuer avec ${activePlan?.name || 'Koda PRO'} (${activePlan?.price || '1,99 €'})`}
              </span>
            </button>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2 text-center pt-3">
            <div className="flex flex-col items-center">
              <ShieldCheck className="w-4 h-4 text-emerald-400 mb-0.5" />
              <span className="text-[10px] font-bold text-white">Paiement vérifié</span>
            </div>
            <div className="flex flex-col items-center">
              <Zap className="w-4 h-4 text-amber-400 mb-0.5" />
              <span className="text-[10px] font-bold text-white">Activation auto</span>
            </div>
            <div className="flex flex-col items-center">
              <Tv className="w-4 h-4 text-cyan-400 mb-0.5" />
              <span className="text-[10px] font-bold text-white">4K &amp; Sans Pub</span>
            </div>
          </div>
        </>
      )}

      {/* STEP 2: INLINE ACCOUNT CREATION / LOGIN (SEAMLESS — NO MENU BOUNCE) */}
      {step === 'auth' && !authUser && (
        <div className="mt-2 rounded-2xl bg-[#111622] border border-white/10 p-4 space-y-4">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-black mb-2">
              <Crown className="w-3 h-3" /> {activePlan?.name} • {activePlan?.price}
            </span>
            <h2 className="text-lg font-black text-white">
              {authTab === 'register' ? 'Créez votre compte pour continuer' : 'Connectez-vous pour payer'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Votre abonnement PRO sera automatiquement rattaché à votre compte.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
            <button
              type="button"
              onClick={() => { setAuthTab('register'); setAuthError(null); }}
              className={`py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                authTab === 'register' ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Nouveau compte</span>
            </button>
            <button
              type="button"
              onClick={() => { setAuthTab('login'); setAuthError(null); }}
              className={`py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                authTab === 'login' ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Déjà un compte</span>
            </button>
          </div>

          <form onSubmit={handleInlineAuthSubmit} className="space-y-3">
            {authTab === 'register' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Nom</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Votre nom complet"
                  className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            )}
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">Adresse e-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemple@email.com"
                className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">Mot de passe</label>
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 4 caractères"
                className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {authError && (
              <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px] font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthLoading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 text-black font-black text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isAuthLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-3.5 h-3.5" />
              )}
              <span>
                {isAuthLoading
                  ? 'Validation...'
                  : authTab === 'register'
                    ? 'Créer mon compte et passer au paiement'
                    : 'Se connecter et passer au paiement'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* STEP 3: IN-APP INTEGRATED PAYMENT (SASPAY SOFTPAY + CARD CHECKOUT) */}
      {step === 'payment' && authUser && (
        <div className="mt-2 space-y-4">
          {/* Order Recap */}
          <div className="rounded-2xl bg-[#111622] border border-amber-400/25 p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase">Offre sélectionnée</p>
              <p className="text-sm font-black text-white flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400 fill-current" />
                <span>{activePlan?.name || 'Koda PRO'}</span>
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Compte : {authUser.email}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-black text-amber-300">{activePlan?.price || '1,99 € / mois'}</p>
              <p className="text-[9.5px] text-emerald-400 font-bold">Sécurisé SasPay</p>
            </div>
          </div>

          {/* Pending Payment Live Waiting Card */}
          {pendingTxId ? (
            <div className="rounded-2xl bg-[#111622] border border-emerald-500/35 p-4 space-y-3.5 text-center">
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-amber-300 font-mono text-xs font-black">
                  {String(Math.floor(countdownSec / 60)).padStart(2, '0')}:
                  {String(countdownSec % 60).padStart(2, '0')}
                </span>
              </div>
              <div>
                <h3 className="text-sm font-black text-white">Confirmation du paiement en cours</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {payStatusText ||
                    'Validez la transaction sur votre téléphone. Votre abonnement PRO s’activera automatiquement dès confirmation.'}
                </p>
                <p className="text-[10.5px] text-amber-300/90 mt-2 bg-amber-500/10 border border-amber-400/20 rounded-xl px-2.5 py-2 leading-snug">
                  Vérifiez que votre réseau mobile/SIM est actif (hors mode avion). Sur Orange Money Cameroun, vous pouvez aussi composer <strong>#150*50#</strong> si la fenêtre USSD ne s’affiche pas.
                </p>
              </div>

              {pendingCheckoutUrl && (
                <a
                  href={pendingCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Rouvrir la page de validation opérateur</span>
                </a>
              )}

              {/* Optional Post-Push OTP Confirmation */}
              {!pendingCheckoutUrl && (
                <div className="pt-2 border-t border-white/10 space-y-2 text-left">
                  <label className="block text-[10px] font-bold text-slate-400">
                    Code OTP reçu par SMS (si demandé par votre opérateur) :
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={postPushOtp}
                      onChange={(e) => setPostPushOtp(e.target.value)}
                      placeholder="Ex: 123456"
                      className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleConfirmPostPushOtp}
                      disabled={!postPushOtp.trim() || isVerifyingTx}
                      className="px-3 py-2 rounded-xl bg-amber-400 text-black text-xs font-black disabled:opacity-50 cursor-pointer"
                    >
                      Valider OTP
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isVerifyingTx}
                  onClick={() => handleVerifyTx(pendingTxId)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isVerifyingTx ? 'animate-spin' : ''}`} />
                  <span>{isVerifyingTx ? 'Vérification...' : 'Vérifier maintenant'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCancelPendingPayment('Annulé par l’utilisateur')}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-500/20 border border-rose-500/35 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#111622] border border-white/10 p-4 space-y-4">
              {/* Method Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
                <button
                  type="button"
                  onClick={() => { setPayMethod('softpay'); setPayError(null); }}
                  className={`py-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    payMethod === 'softpay' ? 'bg-amber-400 text-black' : 'text-slate-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile Money</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setPayMethod('checkout'); setPayError(null); }}
                  className={`py-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    payMethod === 'checkout' ? 'bg-amber-400 text-black' : 'text-slate-300'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Carte / Checkout</span>
                </button>
              </div>

              {payMethod === 'softpay' ? (
                <form onSubmit={handleSubmitSoftpay} className="space-y-3">
                  {loadingNetworks ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Chargement des opérateurs Mobile Money...</span>
                    </div>
                  ) : countries.length === 0 ? (
                    <div className="p-3 rounded-xl bg-black/40 border border-white/10 text-xs text-slate-300 space-y-2">
                      <p>Les opérateurs directs sont momentanément indisponibles. Utilisez le mode Carte / Checkout SasPay.</p>
                      <button
                        type="button"
                        onClick={() => setPayMethod('checkout')}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-black text-[11px] cursor-pointer"
                      >
                        Passer au Checkout SasPay
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">Pays</label>
                        <select
                          value={selectedCountryCode}
                          onChange={(e) => setSelectedCountryCode(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-black/70 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                        >
                          {countries.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.code} • {c.currency})
                            </option>
                          ))}
                        </select>
                      </div>

                      {currentCountry && (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                            Opérateur Mobile Money
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {currentCountry.networks.map((net) => (
                              <button
                                type="button"
                                key={net.code}
                                onClick={() => {
                                  setSelectedNetworkCode(net.code);
                                  setShowOtpField(Boolean(net.otpRequired));
                                }}
                                className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border text-left truncate cursor-pointer transition-all ${
                                  selectedNetworkCode === net.code
                                    ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                    : 'bg-black/40 border-white/10 text-slate-300 hover:border-white/25'
                                }`}
                              >
                                {net.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Numéro Mobile Money ({currentCountry?.name || 'Local'})
                        </label>
                        <div className="flex items-center rounded-xl bg-black/60 border border-white/15 focus-within:border-amber-400 overflow-hidden">
                          <span className="px-3 py-2.5 bg-white/10 text-amber-300 font-mono text-xs font-black border-r border-white/15 shrink-0 select-none">
                            {getDialCode(selectedCountryCode)}
                          </span>
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Ex: 699000000"
                            className="flex-1 px-3 py-2.5 bg-transparent text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                      </div>

                      {showOtpField && (
                        <div>
                          <label className="block text-[11px] font-bold text-amber-300 mb-1">
                            Code OTP opérateur (requis avant paiement)
                          </label>
                          {currentNetwork?.otpInstructions && (
                            <p className="text-[10px] text-slate-400 mb-1">
                              {currentNetwork.otpInstructions}
                            </p>
                          )}
                          <input
                            type="text"
                            required={Boolean(currentNetwork?.otpRequired)}
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value)}
                            placeholder="Saisissez le code OTP généré"
                            className="w-full px-3 py-2 rounded-xl bg-black/60 border border-amber-400/40 text-xs text-white font-mono"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSubmittingPay}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black text-xs shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {isSubmittingPay ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isSubmittingPay
                            ? 'Envoi de la demande...'
                            : `Payer ${activePlan?.price || '1,99 €'} maintenant`}
                        </span>
                      </button>
                    </>
                  )}
                </form>
              ) : (
                <div className="space-y-3 text-center py-2">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Payez par <strong>Carte bancaire (Visa / Mastercard)</strong>, Wave, Orange Money ou MTN MoMo via la page sécurisée SasPay.
                  </p>
                  <button
                    type="button"
                    disabled={isSubmittingPay}
                    onClick={handleStartHostedCheckout}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-black font-black text-xs shadow-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingPay ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CreditCard className="w-4 h-4" />
                    )}
                    <span>
                      {isSubmittingPay
                        ? 'Ouverture...'
                        : `Payer ${activePlan?.price || '1,99 €'} par Carte / Checkout`}
                    </span>
                  </button>
                </div>
              )}

              {payError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px] font-semibold space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{payError}</span>
                  </div>
                  {failedTxId && (
                    <button
                      type="button"
                      onClick={handleRetryFailed}
                      disabled={isSubmittingPay}
                      className="w-full py-2 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-100 font-black text-[11px] cursor-pointer"
                    >
                      Réessayer cette transaction
                    </button>
                  )}
                </div>
              )}

              <p className="text-[10px] text-slate-500 text-center flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>Aucune donnée bancaire stockée sur Koda • Traitement sécurisé SasPay</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
