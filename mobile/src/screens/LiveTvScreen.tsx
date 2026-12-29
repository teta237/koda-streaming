import React, { useState, useEffect, useMemo, useRef } from 'react';
import { fuzzyFilterAndRank } from '../utils/fuzzySearch';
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
  Search,
  Star,
  Play,
  Pause,
  Maximize,
  X,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import Hls from 'hls.js';
import { getBaseApiUrl } from '../services/api';
import { trackEvent } from '../services/analytics';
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

const LiveTvTeaserScreen: React.FC<LiveTvScreenProps> = ({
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
    <div className="w-full min-h-screen bg-[#070a11] text-white px-4 pt-4 pb-28 max-w-6xl mx-auto select-none">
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

// ================= Live TV réelle (catalogue FTA /api/livetv/channels) =================
interface LiveChannel {
  id: string;
  name: string;
  logo: string;
  country: string;
  countryCode: string;
  categories: string[];
  url: string;
}

const LIVETV_FAVS_KEY = 'koda_livetv_favs_v1';
const LIVETV_BAD_KEY = 'koda_livetv_bad_v1';
const LIVETV_CATS = [
  'Tout', 'Populaires', 'Infos', 'Sport', 'Cinéma & Séries', 'Animés & Mangas',
  'Divertissement', 'Musique', 'Documentaire', 'Jeunesse', 'Francophonie', 'Monde & Afrique',
];

const TILE_GRADS = [
  'from-violet-700 via-purple-700 to-indigo-900',
  'from-sky-600 via-blue-700 to-indigo-900',
  'from-rose-700 via-red-700 to-red-900',
  'from-emerald-600 via-teal-700 to-emerald-900',
  'from-amber-500 via-orange-600 to-red-800',
  'from-pink-600 via-rose-700 to-rose-900',
  'from-cyan-600 via-sky-700 to-blue-900',
  'from-slate-700 via-slate-800 to-slate-900',
];
const gradForName = (name: string) =>
  TILE_GRADS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TILE_GRADS.length];

const LiveTvFull: React.FC<{ lang: AppLanguage; onBack: () => void }> = ({ lang, onBack }) => {
  const en = lang === 'en';
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('Tout');
  const [favOnly, setFavOnly] = useState(false);
  const [favs, setFavs] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(LIVETV_FAVS_KEY) || '[]'); } catch { return []; }
  });
  const [playing, setPlaying] = useState<LiveChannel | null>(null);
  const [badLogos, setBadLogos] = useState<Set<string>>(new Set());
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [useProxy, setUseProxy] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState('');
  const [isPlayingUI, setIsPlayingUI] = useState(false);
  const [theatre, setTheatre] = useState(false);
  const lastTrackedChannelRef = useRef<string>('');
  const [badMap, setBadMap] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem(LIVETV_BAD_KEY) || '{}'); } catch { return {}; }
  });
  const markBad = (id: string) => {
    setBadMap((prev) => {
      const next = { ...prev, [id]: Date.now() };
      try { localStorage.setItem(LIVETV_BAD_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const isBad = (id: string) => Boolean(badMap[id] && Date.now() - badMap[id] < 7 * 86400000);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        try {
          const cached = JSON.parse(localStorage.getItem('koda_livetv_cache_v1') || 'null');
          if (cached?.at && Date.now() - cached.at < 3600000 && Array.isArray(cached.channels) && cached.channels.length) {
            if (!cancelled) { setChannels(cached.channels); setLoading(false); }
            return;
          }
        } catch {}
        const base = getBaseApiUrl();
        const res = await fetch(`${base}/api/livetv/channels`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) throw new Error(data?.error || (en ? 'Invalid server response' : 'Réponse invalide du serveur'));
        const list = Array.isArray(data.channels) ? data.channels : [];
        if (!cancelled) setChannels(list);
        try { localStorage.setItem('koda_livetv_cache_v1', JSON.stringify({ at: Date.now(), channels: list })); } catch {}
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Erreur de chargement');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [retryKey]);

  useEffect(() => {
    if (!playing) return;
    setPlayerError('');
    setPlayerLoading(true);
    setUseProxy(false);
    setTheatre(false);
  }, [playing?.id]);

  useEffect(() => {
    if (!playing) return;
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    const base = getBaseApiUrl();
    const src = useProxy
      ? `${base}/api/proxy-stream?url=${encodeURIComponent(playing.url)}&type=hls`
      : playing.url;
    if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    const onFail = () => {
      if (cancelled) return;
      if (!useProxy) setUseProxy(true);
      else { setPlayerError(en ? 'Stream unavailable — try another channel.' : 'Flux indisponible — essayez une autre chaîne.'); setPlayerLoading(false); markBad(playing.id); }
    };
    video.onerror = onFail;
    if (src.toLowerCase().includes('.m3u8') && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => { if ((data as { fatal?: boolean })?.fatal) onFail(); });
    } else {
      video.src = src;
    }
    video.play().catch(() => {});
    return () => {
      cancelled = true;
      if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    };
  }, [playing, useProxy]);

  useEffect(() => () => { if (hlsRef.current) hlsRef.current.destroy(); }, []);

  const toggleFav = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id];
      try { localStorage.setItem(LIVETV_FAVS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const availableCats = useMemo(
    () => LIVETV_CATS.filter((c) => c === 'Tout' || channels.some((ch) => ch.categories?.includes(c))),
    [channels],
  );

  const filtered = useMemo(() => {
    const base = channels.filter((ch) => {
      if (favOnly && !favs.includes(ch.id)) return false;
      if (cat !== 'Tout' && !ch.categories?.includes(cat)) return false;
      return true;
    });
    if (!query.trim()) return base;
    return fuzzyFilterAndRank(base, query, (ch) => ({
      primary: ch.name || '',
      secondary: ch.country || '',
      tags: ch.categories || [],
    }));
  }, [channels, query, cat, favOnly, favs]);

  const goFullscreen = async () => {
    if (theatre) {
      setTheatre(false);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      return;
    }
    try {
      const el = videoRef.current || playerBoxRef.current;
      if (el?.requestFullscreen) await el.requestFullscreen();
    } catch {}
    setTimeout(() => { if (!document.fullscreenElement) setTheatre(true); }, 350);
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const nextChannel: LiveChannel | null = (() => {
    if (!playing) return null;
    const idx = filtered.findIndex((c) => c.id === playing.id);
    for (let i = 1; i <= filtered.length; i++) {
      const cand = filtered[(idx + i) % filtered.length];
      if (cand && cand.id !== playing.id && !isBad(cand.id)) return cand;
    }
    return null;
  })();

  return (
    <div className="w-full min-h-screen bg-[#070a11] text-white px-4 pt-4 pb-28 max-w-6xl mx-auto select-none">
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{en ? 'Back' : 'Retour'}</span>
        </button>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600/20 border border-rose-400/40 text-rose-300 text-[10px] font-black uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
          LIVE
        </span>
        <button
          type="button"
          onClick={() => setFavOnly((v) => !v)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold active:scale-95 transition-transform cursor-pointer ${
            favOnly ? 'bg-amber-500 text-black' : 'bg-white/10 text-white'
          }`}
        >
          <Star className={`w-4 h-4 ${favOnly ? 'fill-black' : ''}`} />
          <span>{en ? 'Favorites' : 'Favoris'}</span>
        </button>
      </div>

      <h1 className="text-xl font-black tracking-tight">{en ? 'Live TV' : 'TV en Direct'} 📺</h1>
      <p className="text-xs text-slate-400 mt-1 mb-3">
        {loading
          ? (en ? 'Loading channels...' : 'Chargement des chaînes...')
          : `${channels.length} ${en ? 'free channels worldwide' : 'chaînes gratuites du monde entier'}`}
      </p>

      <div className="flex items-center gap-2 rounded-xl bg-[#101624] border border-white/10 px-3 py-2.5 mb-3">
        <Search className="w-4 h-4 text-slate-500 shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={en ? 'Search a channel, a country...' : 'Rechercher une chaîne, un pays...'}
          className="flex-1 bg-transparent outline-none text-sm placeholder:text-slate-500 min-w-0"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-2" style={{ scrollbarWidth: 'none' }}>
        {availableCats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`flex-none px-3 py-1.5 rounded-full text-xs font-extrabold active:scale-95 transition-transform cursor-pointer ${
              cat === c ? 'bg-amber-500 text-black' : 'bg-[#121824] border border-white/10 text-slate-300'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin" />
          <span className="text-xs">{en ? 'Loading channels...' : 'Chargement des chaînes...'}</span>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl bg-[#101522] border border-white/10 p-5 text-center">
          <p className="text-sm text-rose-300 mb-3">{error}</p>
          <button
            type="button"
            onClick={() => { setError(''); setLoading(true); setRetryKey((k) => k + 1); }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-black active:scale-95 transition-transform cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {en ? 'Retry' : 'Réessayer'}
          </button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <p className="text-center text-sm text-slate-400 py-12">
          {favOnly
            ? (en ? 'No favorite yet — tap the star on a channel.' : 'Aucun favori pour le moment — touchez l’étoile sur une chaîne.')
            : (en ? 'No channel found.' : 'Aucune chaîne trouvée.')}
        </p>
      )}

      {!loading && !error && filtered.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {filtered.slice(0, 300).map((ch) => {
              const isFav = favs.includes(ch.id);
              return (
                <div
                  key={ch.id}
                  onClick={() => setPlaying(ch)}
                  className={`relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 cursor-pointer active:scale-[0.98] transition-transform bg-gradient-to-br ${gradForName(ch.name)} ${isBad(ch.id) ? 'opacity-60' : ''}`}
                >
                  <button
                    type="button"
                    aria-label={en ? 'Favorite' : 'Favori'}
                    onClick={(e) => { e.stopPropagation(); toggleFav(ch.id); }}
                    className="absolute top-2 left-2 z-10 p-1.5 rounded-lg bg-black/45 backdrop-blur-sm cursor-pointer"
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'text-amber-400 fill-amber-400' : 'text-white'}`} />
                  </button>
                  {isBad(ch.id) ? (
                    <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-700/90 text-white text-[9px] font-black tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> {en ? 'OFFLINE' : 'HORS LIGNE'}
                    </span>
                  ) : (
                    <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black tracking-wider shadow">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
                    </span>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center px-3 pt-2 pb-12">
                    {ch.logo && !badLogos.has(ch.id) ? (
                      <img
                        src={ch.logo}
                        alt={ch.name}
                        loading="lazy"
                        className="max-h-14 max-w-full object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
                        onError={() => setBadLogos((s) => new Set(s).add(ch.id))}
                      />
                    ) : (
                      <span className="text-2xl font-black text-white/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">{ch.name.slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pt-7 pb-2.5">
                    <p className="text-[13px] font-extrabold leading-tight line-clamp-2 text-white">{ch.name}</p>
                    <p className="text-[10px] text-slate-300 truncate mt-0.5">
                      {[ch.country, (ch.categories || [])[0]].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          {filtered.length > 300 && (
            <p className="text-center text-[11px] text-slate-500 mt-4">
              {en
                ? `Showing 300 of ${filtered.length} channels — refine your search.`
                : `Affichage de 300 chaînes sur ${filtered.length} — affine ta recherche.`}
            </p>
          )}
        </>
      )}

      {playing && (
        <div ref={playerBoxRef} className="fixed inset-0 z-[120] bg-black flex flex-col">
          {!theatre && (<div className="flex items-center gap-3 px-4 py-3 shrink-0">
            <button
              type="button"
              onClick={() => { setPlaying(null); setTheatre(false); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{en ? 'Close' : 'Fermer'}</span>
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-extrabold truncate">{playing.name}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {[playing.country, (playing.categories || []).join(' • ')].filter(Boolean).join(' • ')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600/25 border border-rose-400/40 text-rose-300 text-[10px] font-black">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" /> LIVE
            </span>
          </div>)}

          <div className="flex-1 flex items-center justify-center relative bg-black min-h-0">
            <video
              ref={videoRef}
              className={theatre ? 'h-full w-full object-contain' : 'w-full max-h-full'}
              playsInline
              onClick={togglePlay}
              onPlaying={() => {
                setPlayerLoading(false); setIsPlayingUI(true); setPlayerError('');
                if (playing && lastTrackedChannelRef.current !== playing.id) {
                  lastTrackedChannelRef.current = playing.id;
                  trackEvent('channel_play', { mediaId: playing.id, title: playing.name });
                }
                if (playing && badMap[playing.id]) {
                  setBadMap((prev) => {
                    const next = { ...prev };
                    delete next[playing.id];
                    try { localStorage.setItem(LIVETV_BAD_KEY, JSON.stringify(next)); } catch {}
                    return next;
                  });
                }
              }}
              onPause={() => setIsPlayingUI(false)}
              onWaiting={() => setPlayerLoading(true)}
              onCanPlay={() => setPlayerLoading(false)}
            />
            {theatre && (
              <>
                <button
                  type="button"
                  onClick={() => setTheatre(false)}
                  className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
                  aria-label={en ? 'Exit fullscreen' : 'Quitter le plein écran'}
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="absolute bottom-4 inset-x-0 text-center text-[11px] text-slate-400 hidden [@media(orientation:portrait)]:block pointer-events-none">
                  {en ? 'Rotate your phone for fullscreen' : 'Tournez votre téléphone pour le plein écran'}
                </div>
              </>
            )}
            {playerLoading && !playerError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none">
                <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
                <span className="text-xs text-slate-300">{en ? 'Connecting to stream...' : 'Connexion au flux...'}</span>
              </div>
            )}
            {playerError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="text-sm text-rose-300">{playerError}</p>
                <button
                  type="button"
                  onClick={() => { setPlayerError(''); setUseProxy((p) => !p); }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-black active:scale-95 transition-transform cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {en ? 'Retry' : 'Réessayer'}
                </button>
                {nextChannel && (
                  <button
                    type="button"
                    onClick={() => setPlaying(nextChannel)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-bold active:scale-95 transition-transform cursor-pointer max-w-full"
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{en ? 'Next channel: ' : 'Chaîne suivante : '}{nextChannel.name}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {!theatre && (<div className="flex items-center gap-3 px-4 py-3 shrink-0">
            <button
              type="button"
              onClick={togglePlay}
              className="w-11 h-11 rounded-full bg-cyan-500 text-black flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              aria-label={isPlayingUI ? 'Pause' : 'Play'}
            >
              {isPlayingUI ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={goFullscreen}
              className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              aria-label={en ? 'Fullscreen' : 'Plein écran'}
            >
              <Maximize className="w-5 h-5" />
            </button>
            {useProxy && <span className="text-[10px] text-slate-400">via proxy</span>}
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => toggleFav(playing.id)}
              className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              aria-label={en ? 'Favorite' : 'Favori'}
            >
              <Star className={`w-5 h-5 ${favs.includes(playing.id) ? 'text-amber-400 fill-amber-400' : 'text-white'}`} />
            </button>
          </div>)}
        </div>
      )}
    </div>
  );
};

export const LiveTvScreen: React.FC<LiveTvScreenProps> = ({ config, lang = 'fr', onBack }) => {
  if (config?.enabled !== false && config?.status === 'live') {
    return <LiveTvFull lang={lang} onBack={onBack} />;
  }
  return <LiveTvTeaserScreen config={config} lang={lang} onBack={onBack} />;
};
