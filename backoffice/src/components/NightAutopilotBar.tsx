import React, { useEffect, useState } from 'react';
import { Moon, Play, Square, Shield, CheckCircle2 } from 'lucide-react';

interface AutopilotState {
  id: string;
  status: 'idle' | 'running' | 'completed' | 'stopped' | 'error';
  startedAt: number;
  finishedAt?: number;
  round: number;
  currentPhase: string;
  currentCategory: string;
  currentTitle: string;
  animesImported: number;
  moviesImported: number;
  seriesImported: number;
  adultImported: number;
  skippedNoPoster: number;
  skippedNoServers: number;
  skippedDuplicates: number;
  ipGuardPauses: number;
  logs: string[];
}

interface Props {
  showToast: (msg: string) => void;
}

export const NightAutopilotBar: React.FC<Props> = ({ showToast }) => {
  const [state, setState] = useState<AutopilotState | null>(null);
  const [includeAdult, setIncludeAdult] = useState(true);
  const [busy, setBusy] = useState(false);

  const fetchStatus = async () => {
    try {
      const r = await fetch('/api/autopilot/status');
      const d = await r.json();
      if (d?.success && d.state) setState(d.state);
    } catch {}
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    if (!state || state.status !== 'running') return;
    const t = setInterval(fetchStatus, 3000);
    return () => clearInterval(t);
  }, [state?.status]);

  const handleStart = async () => {
    setBusy(true);
    try {
      const r = await fetch('/api/autopilot/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeAdult }),
      });
      const d = await r.json();
      if (d?.success && d.state) {
        setState(d.state);
        showToast('🌙 Mode Nuit lancé sur le VPS ! Tu peux fermer ton PC, tout continue en arrière-plan.');
      } else {
        showToast(d?.error || 'Impossible de lancer le Mode Nuit');
      }
    } catch (e: any) {
      showToast(`Erreur : ${e?.message || e}`);
    } finally {
      setBusy(false);
    }
  };

  const handleStop = async () => {
    try {
      const r = await fetch('/api/autopilot/stop', { method: 'POST' });
      const d = await r.json();
      if (d?.success && d.state) setState(d.state);
    } catch {}
  };

  const isRunning = state?.status === 'running';
  const totalAdded =
    (state?.animesImported || 0) +
    (state?.moviesImported || 0) +
    (state?.seriesImported || 0) +
    (state?.adultImported || 0);

  return (
    <div className="p-4 rounded-xl bg-[#10131c] border border-zinc-800 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
            <Moon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white">Pilote Automatique — Mode Nuit (VPS)</h3>
              {isRunning && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                  En cours • Ronde {state.round}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400">
              Rondes continues : Animés → Films → Séries → AdultZone 4K (affiches + serveurs actifs vérifiés + garde-fou IP).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {!isRunning && (
            <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAdult}
                onChange={(e) => setIncludeAdult(e.target.checked)}
                className="rounded border-zinc-700 bg-zinc-900"
              />
              <span>Inclure AdultZone 4K</span>
            </label>
          )}
          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Arrêter
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleStart}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Lancer le Mode Nuit
            </button>
          )}
        </div>
      </div>

      {state && state.status !== 'idle' && (
        <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80 space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            <div className="p-2 rounded bg-zinc-900/70">
              <div className="text-[10px] text-zinc-400">Total ajoutés</div>
              <div className="text-sm font-bold text-emerald-400">+{totalAdded}</div>
            </div>
            <div className="p-2 rounded bg-zinc-900/70">
              <div className="text-[10px] text-zinc-400">Animés</div>
              <div className="text-sm font-bold text-white">+{state.animesImported}</div>
            </div>
            <div className="p-2 rounded bg-zinc-900/70">
              <div className="text-[10px] text-zinc-400">Films</div>
              <div className="text-sm font-bold text-white">+{state.moviesImported}</div>
            </div>
            <div className="p-2 rounded bg-zinc-900/70">
              <div className="text-[10px] text-zinc-400">Séries</div>
              <div className="text-sm font-bold text-white">+{state.seriesImported}</div>
            </div>
            <div className="p-2 rounded bg-zinc-900/70">
              <div className="text-[10px] text-zinc-400">AdultZone</div>
              <div className="text-sm font-bold text-white">+{state.adultImported}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
            <span className="truncate">
              {isRunning ? (
                <>
                  Phase : <strong className="text-zinc-200">{state.currentPhase}</strong> ·{' '}
                  <span className="text-emerald-300">{state.currentCategory}</span>
                  {state.currentTitle ? ` — ${state.currentTitle}` : ''}
                </>
              ) : (
                <span className="inline-flex items-center gap-1 text-zinc-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Statut : {state.status === 'completed' ? 'Terminé' : state.status === 'stopped' ? 'Arrêté' : 'Erreur'}
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-2 shrink-0">
              <Shield className="w-3 h-3 text-emerald-400" />
              Sans affiche: {state.skippedNoPoster} · Serveurs HS: {state.skippedNoServers} · Doublons: {state.skippedDuplicates}
            </span>
          </div>

          {state.logs.length > 0 && (
            <div className="max-h-32 overflow-y-auto rounded bg-black/50 p-2 font-mono text-[11px] text-zinc-300 space-y-0.5">
              {state.logs.slice(-20).map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
