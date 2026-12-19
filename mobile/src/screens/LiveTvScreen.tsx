import React, { useState, useEffect, useMemo, useRef } from 'react';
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
    const q = query.trim().toLowerCase();
    return channels.filter((ch) => {
      if (favOnly && !favs.includes(ch.id)) return false;
      if (cat !== 'Tout' && !ch.categories?.includes(cat)) return false;
      if (q && !`${ch.name} ${ch.country}`.toLowerCase().includes(q)) return false;
      return true;
    });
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
    <div className="w-full min-h-screen bg-[#070a11] text-white px-4 pt-4 pb-28 max-w-md mx-auto select-none">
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
                  className="relative rounded-2xl bg-[#101522] border border-white/8 p-3 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <button
                    type="button"
                    aria-label={en ? 'Favorite' : 'Favori'}
                    onClick={(e) => { e.stopPropagation(); toggleFav(ch.id); }}
                    className="absolute top-2 right-2 z-10 p-1 rounded-lg bg-black/40 cursor-pointer"
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}`} />
                  </button>
                  <div className="h-12 flex items-center justify-center rounded-xl bg-white/5 px-2 mb-2 overflow-hidden">
                    {ch.logo && !badLogos.has(ch.id) ? (
                      <img
                        src={ch.logo}
                        alt={ch.name}
                        loading="lazy"
                        className="max-h-10 max-w-full object-contain"
                        onError={() => setBadLogos((s) => new Set(s).add(ch.id))}
                      />
                    ) : (
                      <span className="text-lg font-black text-slate-300">{ch.name.slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <p className="text-xs font-extrabold leading-tight line-clamp-2 min-h-[2em]">{ch.name}</p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {[ch.country, (ch.categories || [])[0]].filter(Boolean).join(' • ')}
                  </p>
                  {isBad(ch.id) ? (
                    <span className="inline-flex items-center gap-1 mt-1.5 text-[9px] font-black tracking-wider text-slate-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-500" /> {en ? 'OFFLINE' : 'HORS LIGNE'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 mt-1.5 text-[9px] font-black tracking-wider text-rose-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" /> LIVE
                    </span>
                  )}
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
