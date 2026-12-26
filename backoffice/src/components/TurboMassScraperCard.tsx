import React, { useEffect, useState } from 'react';
import { Flame, Play, Square, CheckCircle2, Shield, RefreshCw } from 'lucide-react';

interface TurboJob {
  id: string;
  mediaType: 'movie' | 'series' | 'all';
  targetCount: number;
  query: string;
  verifyPlayableServers: boolean;
  publishImmediately: boolean;
  status: 'running' | 'completed' | 'stopped' | 'error';
  startedAt: number;
  finishedAt?: number;
  processed: number;
  importedCount: number;
  skippedNoServersCount: number;
  skippedDuplicatesCount: number;
  failedCount: number;
  totalCandidates: number;
  currentTitle: string;
  logs: string[];
}

interface Props {
  showToast: (msg: string) => void;
}

export const TurboMassScraperCard: React.FC<Props> = ({ showToast }) => {
  const [mediaType, setMediaType] = useState<'movie' | 'series' | 'all'>('movie');
  const [count, setCount] = useState<number>(500);
  const [query, setQuery] = useState('');
  const [verifyPlayableServers, setVerifyPlayableServers] = useState(true);
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [job, setJob] = useState<TurboJob | null>(null);
  const [starting, setStarting] = useState(false);

  // Reconnect to any active background job on mount
  useEffect(() => {
    fetch('/api/turbo-scrape/active')
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d.job) setJob(d.job);
      })
      .catch(() => {});
  }, []);

  // Poll every 2s while job is running
  useEffect(() => {
    if (!job || job.status !== 'running') return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/turbo-scrape/status/${job.id}`);
        const d = await res.json();
        if (d?.success && d.job) {
          setJob(d.job);
          if (d.job.status !== 'running') {
            showToast(
              `Turbo Scrape terminé : ${d.job.importedCount} titre(s) importé(s) avec serveurs vérifiés.`
            );
          }
        }
      } catch {}
    }, 2000);
    return () => clearInterval(t);
  }, [job?.id, job?.status]);

  const handleStart = async () => {
    setStarting(true);
    try {
      const res = await fetch('/api/turbo-scrape/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaType,
          count,
          query: query.trim(),
          verifyPlayableServers,
          publishImmediately,
        }),
      });
      const d = await res.json();
      if (d?.success && d.job) {
        setJob(d.job);
        showToast(`Scraping massif lancé (${count} titres en arrière-plan sur le VPS).`);
      } else {
        showToast(d?.error || 'Impossible de lancer le scraping massif');
      }
    } catch (e: any) {
      showToast(`Erreur réseau : ${e?.message || e}`);
    } finally {
      setStarting(false);
    }
  };

  const handleStop = async () => {
    if (!job) return;
    try {
      const res = await fetch(`/api/turbo-scrape/stop/${job.id}`, { method: 'POST' });
      const d = await res.json();
      if (d?.success && d.job) setJob(d.job);
    } catch {}
  };

  const isRunning = job?.status === 'running';
  const pct = job
    ? Math.min(100, Math.round((job.importedCount / Math.max(1, job.targetCount)) * 100))
    : 0;
  const elapsedSec = job
    ? Math.max(1, Math.round(((job.finishedAt || Date.now()) - job.startedAt) / 1000))
    : 0;
  const ratePerMin = job && elapsedSec > 0 ? Math.round((job.importedCount / elapsedSec) * 60) : 0;

  return (
    <div className="p-4 sm:p-5 rounded-xl bg-[#11131a] border border-zinc-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              Importation Turbo en Masse (100 à 1 000 titres)
            </h3>
            <p className="text-xs text-zinc-400">
              Exécution en arrière-plan sur VPS (toutes saisons incluses + vérification des serveurs vidéo actifs).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRunning ? (
            <button
              onClick={handleStop}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Arrêter
            </button>
          ) : (
            <button
              onClick={handleStart}
              disabled={starting}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {starting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              Lancer ({count})
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">Type de contenu</label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
            {(
              [
                ['movie', 'Films'],
                ['series', 'Séries'],
                ['all', 'Mix'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                disabled={isRunning}
                onClick={() => setMediaType(val)}
                className={`py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  mediaType === val ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">Quantité à importer</label>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
            {[100, 250, 500, 1000].map((n) => (
              <button
                key={n}
                type="button"
                disabled={isRunning}
                onClick={() => setCount(n)}
                className={`py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  count === n ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-400 mb-1">Mot-clé (optionnel)</label>
          <input
            type="text"
            disabled={isRunning}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Vide = nouveautés récentes"
            className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-col justify-center gap-1.5 pt-1">
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRunning}
              checked={verifyPlayableServers}
              onChange={(e) => setVerifyPlayableServers(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-900 text-emerald-500"
            />
            <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Serveurs vidéo vérifiés uniquement</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              disabled={isRunning}
              checked={publishImmediately}
              onChange={(e) => setPublishImmediately(e.target.checked)}
              className="rounded border-zinc-700 bg-zinc-900 text-emerald-500"
            />
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Publier directement sur mobile</span>
          </label>
        </div>
      </div>

      {/* Live Progress */}
      {job && (
        <div className="p-3.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  job.status === 'running'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : job.status === 'completed'
                    ? 'bg-sky-500/15 text-sky-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {job.status === 'running'
                  ? 'En cours'
                  : job.status === 'completed'
                  ? 'Terminé'
                  : job.status === 'stopped'
                  ? 'Arrêté'
                  : 'Erreur'}
              </span>
              <span className="text-white font-semibold">
                {job.importedCount} / {job.targetCount} importés
              </span>
              {ratePerMin > 0 && (
                <span className="text-zinc-400">({ratePerMin} titres/min)</span>
              )}
            </div>
            <div className="text-zinc-400">
              Ignorés sans serveur : <strong className="text-zinc-200">{job.skippedNoServersCount}</strong> · Erreurs :{' '}
              <strong className="text-zinc-200">{job.failedCount}</strong> · {elapsedSec}s
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-zinc-900 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {job.status === 'running' && job.currentTitle && (
            <div className="text-[11px] text-zinc-400 truncate">
              Extraction en cours : <span className="text-zinc-200">{job.currentTitle}</span>
            </div>
          )}

          <div className="max-h-36 overflow-y-auto rounded bg-black/50 p-2 font-mono text-[11px] text-zinc-300 space-y-0.5">
            {job.logs.slice(-25).map((l, idx) => (
              <div key={idx} className="truncate">
                {l}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
