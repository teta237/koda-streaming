import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Sliders,
  Wifi,
  Globe,
  Lock,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Download,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  AppLanguage,
  PreferredQuality,
  UserSettings,
  clearAppCacheOnly,
  estimateLocalCacheKb,
  getUserSettings,
  subscribeUserSettings,
  updateUserSettings,
} from '../services/userSettings';
import { tr } from '../services/i18n';
import { changeAdultPin, createAdultPin } from '../services/api';
import { CURRENT_APK_VERSION, CURRENT_WEB_BUNDLE_VERSION, getNativeAppIdentity, maxSemver } from '../services/otaUpdate';
import { AuthUser } from '../components/AccountDrawer';

interface SettingsScreenProps {
  onBack: () => void;
  isVip: boolean;
  authUser: AuthUser | null;
  pinKey: string;
  hasAdultPin: boolean;
  isAdultUnlocked: boolean;
  downloadsCount: number;
  historyCount: number;
  onPinUpdated: () => void;
  onLockAdultZone: () => void;
  onClearHistory: () => void;
  onCheckUpdates: () => void;
  onRefreshCatalog: () => void;
}

const QUALITY_OPTIONS: Array<{ value: PreferredQuality; label: string; hint: string }> = [
  { value: 'auto', label: 'Auto', hint: 'Adaptatif' },
  { value: '360p', label: '360p', hint: '~180 Mo/h' },
  { value: '480p', label: '480p', hint: '~350 Mo/h' },
  { value: '720p', label: '720p', hint: '~700 Mo/h' },
  { value: '1080p', label: '1080p', hint: '~1.4 Go/h' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onBack,
  isVip,
  authUser,
  pinKey,
  hasAdultPin,
  isAdultUnlocked,
  downloadsCount,
  historyCount,
  onPinUpdated,
  onLockAdultZone,
  onClearHistory,
  onCheckUpdates,
  onRefreshCatalog,
}) => {
  const [settings, setSettings] = useState<UserSettings>(() => getUserSettings());
  const [cacheKb, setCacheKb] = useState<number>(() => estimateLocalCacheKb());
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const [pinSectionOpen, setPinSectionOpen] = useState<boolean>(false);
  const [oldPin, setOldPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [isSavingPin, setIsSavingPin] = useState<boolean>(false);
  const [liveAppVersion, setLiveAppVersion] = useState<string>(() =>
    maxSemver(CURRENT_APK_VERSION, CURRENT_WEB_BUNDLE_VERSION, localStorage.getItem('koda_ota_version'))
  );

  useEffect(() => {
    getNativeAppIdentity()
      .then((id) => {
        setLiveAppVersion(
          maxSemver(
            CURRENT_APK_VERSION,
            CURRENT_WEB_BUNDLE_VERSION,
            id?.versionName,
            id?.otaVersion,
            localStorage.getItem('koda_ota_version')
          )
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return subscribeUserSettings((next) => setSettings(next));
  }, []);

  const lang: AppLanguage = settings.language;

  const notify = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 3200);
  };

  const handleUpdate = (patch: Partial<UserSettings>) => {
    const updated = updateUserSettings(patch);
    setSettings(updated);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,12}$/.test(newPin)) {
      notify(
        lang === 'en'
          ? 'PIN must be at least 4 digits.'
          : 'Le code PIN doit contenir au moins 4 chiffres.',
        false
      );
      return;
    }
    setIsSavingPin(true);
    try {
      const resp = hasAdultPin
        ? await changeAdultPin(pinKey, oldPin, newPin)
        : await createAdultPin(pinKey, newPin);
      if (resp.success) {
        setOldPin('');
        setNewPin('');
        setPinSectionOpen(false);
        onPinUpdated();
        notify(lang === 'en' ? 'PIN code saved.' : 'Code PIN enregistré avec succès.');
      } else {
        notify(
          resp.error || (lang === 'en' ? 'Incorrect old PIN.' : 'Ancien code PIN incorrect.'),
          false
        );
      }
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleClearCache = () => {
    const freed = clearAppCacheOnly();
    setCacheKb(estimateLocalCacheKb());
    onRefreshCatalog();
    notify(
      lang === 'en'
        ? `Cache cleared (${freed} KB freed).`
        : `Cache vidé (${freed} Ko libérés) et catalogue rafraîchi.`
    );
  };

  const handleClearHist = () => {
    onClearHistory();
    notify(lang === 'en' ? 'Watch history cleared.' : 'Historique de lecture effacé.');
  };

  const selectedQualityMeta = QUALITY_OPTIONS.find((q) => q.value === settings.preferredQuality);

  return (
    <div className="w-full min-h-screen bg-black text-white px-3.5 pt-3 pb-28 max-w-6xl mx-auto select-none space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-white active:scale-95 transition-transform cursor-pointer"
          aria-label={tr('common.back', lang)}
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-black text-white tracking-tight truncate">
            {tr('settings.title', lang)}
          </h1>
          <p className="text-[11px] text-slate-400 truncate">{tr('settings.subtitle', lang)}</p>
        </div>
        {isVip && (
          <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-black shrink-0">
            VIP
          </span>
        )}
      </div>

      {toast && (
        <div
          className={`p-3 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            toast.ok
              ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500/35 text-rose-300'
          }`}
        >
          {toast.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 1. QUALITÉ VIDÉO & ÉCO-DATA */}
      <section className="p-4 rounded-2xl bg-[#121824] border border-white/10 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <span>{tr('settings.section.playback', lang)}</span>
          </h2>
          {selectedQualityMeta && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
              {selectedQualityMeta.label} • {selectedQualityMeta.hint}
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-400">
            {tr('settings.preferredQuality', lang)}
          </span>
          <div className="grid grid-cols-5 gap-1.5">
            {QUALITY_OPTIONS.map((opt) => {
              const active = settings.preferredQuality === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleUpdate({ preferredQuality: opt.value })}
                  className={`py-2 px-1 rounded-xl text-center transition-all cursor-pointer border ${
                    active
                      ? 'bg-emerald-400 text-black border-emerald-300 font-black shadow-lg shadow-emerald-500/15'
                      : 'bg-black/40 text-slate-300 border-white/10 hover:border-white/25 font-bold'
                  }`}
                >
                  <div className="text-[11px] leading-tight">{opt.label}</div>
                  <div
                    className={`text-[8.5px] leading-tight mt-0.5 ${
                      active ? 'text-black/75' : 'text-slate-500'
                    }`}
                  >
                    {opt.hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Data Saver Toggle */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{tr('settings.dataSaver', lang)}</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              {tr('settings.dataSaverDesc', lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleUpdate({ dataSaver: !settings.dataSaver })}
            className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
              settings.dataSaver ? 'bg-emerald-400' : 'bg-white/20'
            }`}
            aria-label={tr('settings.dataSaver', lang)}
          >
            <span
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                settings.dataSaver ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Auto-play Next Toggle */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">{tr('settings.autoPlayNext', lang)}</div>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              {tr('settings.autoPlayNextDesc', lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleUpdate({ autoPlayNext: !settings.autoPlayNext })}
            className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
              settings.autoPlayNext ? 'bg-emerald-400' : 'bg-white/20'
            }`}
            aria-label={tr('settings.autoPlayNext', lang)}
          >
            <span
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                settings.autoPlayNext ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Download Wi-Fi Only Toggle */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{tr('settings.downloadWifiOnly', lang)}</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              {tr('settings.downloadWifiOnlyDesc', lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleUpdate({ downloadWifiOnly: !settings.downloadWifiOnly })}
            className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
              settings.downloadWifiOnly ? 'bg-sky-400' : 'bg-white/20'
            }`}
            aria-label={tr('settings.downloadWifiOnly', lang)}
          >
            <span
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                settings.downloadWifiOnly ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* 2. LANGUE FR / EN */}
      <section className="p-4 rounded-2xl bg-[#121824] border border-white/10 space-y-3">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Globe className="w-4 h-4 text-sky-400" />
          <span>{tr('settings.section.language', lang)}</span>
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleUpdate({ language: 'fr' })}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 border cursor-pointer transition-all ${
              lang === 'fr'
                ? 'bg-white text-black border-white'
                : 'bg-black/40 text-slate-300 border-white/10 hover:border-white/25'
            }`}
          >
            <span>🇫🇷</span>
            <span>Français</span>
          </button>
          <button
            type="button"
            onClick={() => handleUpdate({ language: 'en' })}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 border cursor-pointer transition-all ${
              lang === 'en'
                ? 'bg-white text-black border-white'
                : 'bg-black/40 text-slate-300 border-white/10 hover:border-white/25'
            }`}
          >
            <span>🇬🇧</span>
            <span>English</span>
          </button>
        </div>
      </section>

      {/* 3. SÉCURITÉ ADULTZONE & CODE PIN */}
      <section className="p-4 rounded-2xl bg-[#121824] border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-400" />
            <span>{tr('settings.section.security', lang)}</span>
          </h2>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              hasAdultPin
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-white/10 text-slate-400'
            }`}
          >
            {hasAdultPin ? tr('settings.pinConfigured', lang) : tr('settings.pinNotSet', lang)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPinSectionOpen((v) => !v)}
          className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
        >
          <span>{hasAdultPin ? tr('settings.pinEdit', lang) : tr('settings.pinCreate', lang)}</span>
          {pinSectionOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {pinSectionOpen && (
          <form onSubmit={handlePinSubmit} className="space-y-2 pt-1">
            {hasAdultPin && (
              <input
                type="password"
                inputMode="numeric"
                value={oldPin}
                onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder={lang === 'en' ? 'Current PIN' : 'Ancien code PIN'}
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-white/40"
              />
            )}
            <input
              type="password"
              inputMode="numeric"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
              placeholder={
                lang === 'en' ? 'New PIN (4+ digits)' : 'Nouveau code PIN (4 chiffres min.)'
              }
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-white/40"
            />
            <button
              type="submit"
              disabled={isSavingPin}
              className="w-full py-2.5 rounded-xl bg-white text-black font-black text-xs cursor-pointer disabled:opacity-50"
            >
              {isSavingPin ? '...' : tr('common.save', lang)}
            </button>
          </form>
        )}

        {isAdultUnlocked && (
          <button
            type="button"
            onClick={() => {
              onLockAdultZone();
              notify(lang === 'en' ? 'AdultZone locked.' : 'AdultZone verrouillée.');
            }}
            className="w-full py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-black cursor-pointer"
          >
            {tr('settings.lockAdult', lang)}
          </button>
        )}
      </section>

      {/* 4. STOCKAGE & CACHE */}
      <section className="p-4 rounded-2xl bg-[#121824] border border-white/10 space-y-3">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Trash2 className="w-4 h-4 text-amber-400" />
          <span>{tr('settings.section.storage', lang)}</span>
        </h2>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
            <div className="text-[10px] text-slate-400">{tr('settings.cacheEstimated', lang)}</div>
            <div className="text-sm font-black text-white mt-0.5">{cacheKb} Ko</div>
          </div>
          <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Download className="w-3 h-3 text-emerald-400" />
              <span>{tr('settings.offlineFiles', lang)}</span>
            </div>
            <div className="text-sm font-black text-white mt-0.5">{downloadsCount}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleClearCache}
            className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
            <span>{tr('settings.clearCache', lang)}</span>
          </button>
          <button
            type="button"
            onClick={handleClearHist}
            className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-slate-300" />
            <span>
              {tr('settings.clearHistory', lang)} ({historyCount})
            </span>
          </button>
        </div>
      </section>

      {/* 5. À PROPOS DE KODA */}
      <section className="p-4 rounded-2xl bg-[#121824] border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <span>{tr('settings.section.about', lang)}</span>
          </h2>
          <span className="text-[11px] font-black text-emerald-300">
            Koda v{liveAppVersion}
          </span>
        </div>

        {authUser && (
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">
              {authUser.username} ({authUser.email})
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onCheckUpdates}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 text-black font-black text-xs flex items-center justify-center gap-2 active:scale-98 transition-transform cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{tr('settings.checkUpdates', lang)}</span>
        </button>
      </section>
    </div>
  );
};
