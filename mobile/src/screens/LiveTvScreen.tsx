import React, { useState } from 'react';
import {
  ArrowLeft,
  Radio,
  Globe2,
  Trophy,
  Newspaper,
  Film,
  Sparkles,
  Bell,
  CheckCircle2,
  Tv,
  Languages,
} from 'lucide-react';
import { AppLanguage } from '../services/userSettings';

export interface LiveTvConfig {
  enabled: boolean;
  status: 'coming_soon' | 'live';
  title?: string;
  message?: string;
}

interface LiveTvScreenProps {
  config?: LiveTvConfig | null;
  lang?: AppLanguage;
  onBack: () => void;
}

const NOTIFY_STORAGE_KEY = 'koda_livetv_notify_me_v1';

export const LiveTvScreen: React.FC<LiveTvScreenProps> = ({
  config,
  lang = 'fr',
  onBack,
}) => {
  const [notifyMe, setNotifyMe] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NOTIFY_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleToggleNotify = () => {
    const next = !notifyMe;
    setNotifyMe(next);
    try {
      localStorage.setItem(NOTIFY_STORAGE_KEY, next ? '1' : '0');
    } catch {}
  };

  const title =
    config?.title?.trim() ||
    (lang === 'en' ? 'Live TV is coming soon!' : 'La télévision en direct arrive bientôt !');

  const message =
    config?.message?.trim() ||
    (lang === 'en'
      ? 'Get ready to discover thousands of TV channels from around the world: news, entertainment, sports, movies and much more, in multiple languages.'
      : 'Préparez-vous à découvrir des milliers de chaînes du monde entier : actualités, divertissement, sport, cinéma et bien plus encore, dans plusieurs langues.');

  const highlights = [
    {
      icon: Globe2,
      color: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/25',
      title: lang === 'en' ? 'Global & African Channels' : 'Chaînes du monde & Afrique',
      desc: lang === 'en' ? 'France, Africa, Europe, USA & Asia' : 'Chaînes africaines, françaises & internationales',
    },
    {
      icon: Trophy,
      color: 'text-amber-400 bg-amber-500/15 border-amber-500/25',
      title: lang === 'en' ? 'Live Sports' : 'Sport en direct',
      desc: lang === 'en' ? 'Football, combat sports, competitions' : 'Football, matchs majeurs & compétitions',
    },
    {
      icon: Newspaper,
      color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
      title: lang === 'en' ? '24/7 News' : 'Actualités 24h/24',
      desc: lang === 'en' ? 'Continuous international news' : 'Info en continu et grands débats',
    },
    {
      icon: Film,
      color: 'text-rose-400 bg-rose-500/15 border-rose-500/25',
      title: lang === 'en' ? 'Movies & Entertainment' : 'Cinéma & Divertissement',
      desc: lang === 'en' ? 'Series, shows, music & documentaries' : 'Séries, divertissement, documentaires & jeunesse',
    },
  ];

  return (
    <div className="w-full min-h-screen bg-[#070a11] text-white px-4 pt-4 pb-28 max-w-md mx-auto select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-5">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'en' ? 'Back' : 'Retour'}</span>
        </button>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[10px] font-black uppercase tracking-wider">
          <Sparkles className="w-3 h-3" />
          {lang === 'en' ? 'Coming Soon' : 'Bientôt disponible'}
        </span>
      </div>

      {/* Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#121827] via-[#0d121d] to-[#090d16] border border-white/10 p-6 text-center shadow-2xl mb-5">
        <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-60 h-44 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-0 w-48 h-40 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative z-10 flex flex-col items-center">
          <div className="relative mb-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 via-cyan-400 to-amber-400 p-[1.5px] shadow-xl shadow-emerald-500/20">
              <div className="w-full h-full rounded-2xl bg-[#0b101b] flex items-center justify-center">
                <Tv className="w-8 h-8 text-emerald-400" />
              </div>
            </div>
            <span className="absolute -top-1.5 -right-2 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9px] font-black tracking-wider flex items-center gap-1 shadow">
              <Radio className="w-2.5 h-2.5 animate-pulse" />
              LIVE
            </span>
          </div>

          <h1 className="text-xl font-black text-white tracking-tight leading-snug mb-2.5">
            {title}
          </h1>

          <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
            {message}
          </p>

          <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10.5px] font-semibold text-slate-300">
            <Languages className="w-3.5 h-3.5 text-cyan-400" />
            <span>
              {lang === 'en'
                ? 'French • English • Arabic • International'
                : 'Français • Anglais • Arabe • Multi-langues'}
            </span>
          </div>
        </div>
      </div>

      {/* Upcoming Categories Grid */}
      <div className="mb-5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2.5 px-0.5">
          {lang === 'en' ? 'What awaits you' : 'Au programme prochainement'}
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-[#101522] border border-white/8 p-3.5 flex flex-col gap-2"
              >
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${item.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-white leading-tight">{item.title}</h3>
                  <p className="text-[10.5px] text-slate-400 mt-0.5 leading-snug">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Notify Me CTA */}
      <div className="rounded-2xl bg-[#101522] border border-white/10 p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-white">
            {lang === 'en' ? 'Launch alert' : 'Être averti du lancement'}
          </p>
          <p className="text-[10.5px] text-slate-400 mt-0.5">
            {notifyMe
              ? lang === 'en'
                ? 'You will be notified as soon as Live TV opens.'
                : 'Vous serez prévenu dès l’ouverture de la TV en direct.'
              : lang === 'en'
                ? 'Receive a notification when channels go live.'
                : 'Recevez une alerte dès l’activation des chaînes.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleNotify}
          className={`px-3.5 py-2 rounded-xl text-[11px] font-black flex items-center gap-1.5 shrink-0 active:scale-95 transition-all cursor-pointer ${
            notifyMe
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-black'
          }`}
        >
          {notifyMe ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Active' : 'Activé'}</span>
            </>
          ) : (
            <>
              <Bell className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'Notify me' : 'M’avertir'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
